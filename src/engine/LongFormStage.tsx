import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PlayableItem, QualityMode } from '../types/studio';
import type { CameraCoords, MosaicStageHandle } from './MosaicStage';
import { applySolvePose, resetCubiesSolved } from './cubeMath';
import { CUBIE_SPACING, loadImageElement } from './rubiksGeometry';
import {
  buildAtlasMosaicRig,
  buildEaselStand,
  buildVoidGlossyFloor,
  drawPortraitCanvas,
} from './longFormEngine';
import {
  LF_COLS,
  compileAtlasChoreography,
  type CompiledAtlasChoreography,
} from './longFormChoreography';

interface LongFormStageProps {
  item: PlayableItem;
  timeRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  qualityMode: QualityMode;
  loop?: boolean;
  forceFullQuality?: boolean;
  freeCamera?: boolean;
  onCameraChange?: (coords: CameraCoords) => void;
  onEnded?: () => void;
  onReady?: (choreo: CompiledAtlasChoreography) => void;
  onTogglePlay?: () => void;
  className?: string;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function computeCoords(camera: THREE.PerspectiveCamera, controls: OrbitControls): CameraCoords {
  const offset = camera.position.clone().sub(controls.target);
  const horiz = Math.hypot(offset.x, offset.z) || 0.0001;
  const pitch = Math.round(THREE.MathUtils.radToDeg(Math.atan2(offset.y, horiz)));
  const yaw = Math.round(THREE.MathUtils.radToDeg(Math.atan2(offset.x, offset.z)));
  return {
    pos: [round2(camera.position.x), round2(camera.position.y), round2(camera.position.z)],
    target: [round2(controls.target.x), round2(controls.target.y), round2(controls.target.z)],
    fov: round2(camera.fov),
    rot: [pitch, yaw, 0],
    zoomSlider: 0,
  };
}

/**
 * Dedicated 16:9 Three.js stage for Long-Form easel templates (Atlas).
 * - Pitch-black void studio (no walls!) + subtle glossy black floor reflection
 * - Articulated matte-black laptop-stand style easel with bottom ledge (tilts 0° -> 16°)
 * - 144 (9×16) full 3×3 Rubik's cubes with randomized side colors + dynamic swappable hero solve rig
 */
export const LongFormStage = forwardRef<MosaicStageHandle, LongFormStageProps>(function LongFormStage(
  {
    item,
    timeRef,
    isPlaying,
    qualityMode,
    loop = false,
    forceFullQuality = false,
    freeCamera = false,
    onCameraChange,
    onEnded,
    onReady,
    onTogglePlay,
    className = '',
  },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const freeCameraRef = useRef(freeCamera);
  const loopRef = useRef(loop);
  const onEndedRef = useRef(onEnded);
  const onReadyRef = useRef(onReady);
  const onCameraChangeRef = useRef(onCameraChange);

  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const readyRef = useRef(false);
  const choreoRef = useRef<CompiledAtlasChoreography | null>(null);
  const rollDegRef = useRef(0);
  const zoomBaseDistRef = useRef(18);
  const zoomOffsetRef = useRef(0);
  const lastHeroIndexRef = useRef(-1);
  const renderNowRef = useRef<(t: number) => void>(() => {});

  isPlayingRef.current = isPlaying;
  freeCameraRef.current = freeCamera;
  loopRef.current = loop;
  onEndedRef.current = onEnded;
  onReadyRef.current = onReady;
  onCameraChangeRef.current = onCameraChange;

  const emitCamera = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    const c = computeCoords(cam, ctrl);
    c.rot[2] = Math.round(rollDegRef.current);
    c.zoomSlider = zoomOffsetRef.current;
    onCameraChangeRef.current?.(c);
  };

  useImperativeHandle(ref, () => ({
    setTime: (seconds: number) => {
      timeRef.current = seconds;
      renderNowRef.current(seconds);
    },
    getCanvas: () => rendererRef.current?.domElement ?? null,
    getChoreography: () => choreoRef.current,
    isReady: () => readyRef.current,
    getCameraState: () => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return null;
      const c = computeCoords(cam, ctrl);
      c.rot[2] = Math.round(rollDegRef.current);
      c.zoomSlider = zoomOffsetRef.current;
      return c;
    },
    panCamera: (axis, delta) => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      cam.position[axis] += delta;
      ctrl.target[axis] += delta;
      ctrl.update();
      renderNowRef.current(timeRef.current);
      emitCamera();
    },
    rotateCamera: (axis, deg) => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      if (axis === 'z') {
        rollDegRef.current += deg;
      } else {
        const offset = cam.position.clone().sub(ctrl.target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        if (axis === 'y') spherical.theta += THREE.MathUtils.degToRad(deg);
        if (axis === 'x') {
          spherical.phi = Math.max(0.12, Math.min(Math.PI - 0.12, spherical.phi - THREE.MathUtils.degToRad(deg)));
        }
        offset.setFromSpherical(spherical);
        cam.position.copy(ctrl.target).add(offset);
      }
      ctrl.update();
      renderNowRef.current(timeRef.current);
      emitCamera();
    },
    setZoomOffset: (val) => {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      const clamped = Math.max(-100, Math.min(100, val));
      zoomOffsetRef.current = clamped;
      const dir = cam.position.clone().sub(ctrl.target).normalize();
      const targetDist = Math.max(3.5, zoomBaseDistRef.current * (1 - (clamped / 100) * 0.55));
      cam.position.copy(ctrl.target).addScaledVector(dir, targetDist);
      ctrl.update();
      renderNowRef.current(timeRef.current);
      emitCamera();
    },
  }));

  useEffect(() => {
    const ctrl = controlsRef.current;
    const cam = cameraRef.current;
    if (!ctrl || !cam) return;
    ctrl.enabled = freeCamera && !forceFullQuality;
    if (freeCamera && !forceFullQuality) {
      zoomBaseDistRef.current = cam.position.distanceTo(ctrl.target);
      zoomOffsetRef.current = 0;
      rollDegRef.current = 0;
      emitCamera();
    }
  }, [freeCamera, forceFullQuality]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let rafId = 0;
    const choreo = compileAtlasChoreography(item.seed);
    choreoRef.current = choreo;
    readyRef.current = false;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    rendererRef.current = renderer;
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const glVendor = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(glVendor);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl || forceFullQuality;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initialW = container.clientWidth || item.width || 640;
    const initialH = container.clientHeight || item.height || 360;
    const dpr = forceFullQuality ? 1 : Math.min(window.devicePixelRatio || 1, qualityMode === 'live-3d' ? 2 : 1.25);
    renderer.setPixelRatio(dpr);
    renderer.setSize(initialW, initialH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#030406'); // Pitch-black void, zero walls!

    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.2, 160);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = false;
    controls.enabled = freeCameraRef.current && !forceFullQuality;
    controls.minDistance = 3.0;
    controls.maxDistance = 65.0;
    controlsRef.current = controls;

    controls.addEventListener('change', () => {
      if (freeCameraRef.current) emitCamera();
    });

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.52;
    pmremGenerator.dispose();

    // Dramatic studio void lighting sculpting the matte-black easel & glossy Rubik's stickers
    const hemi = new THREE.HemisphereLight('#E2E8F0', '#1E293B', 0.48);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFFBF2', 1.45);
    keyLight.position.set(11, 20, 14);
    keyLight.castShadow = !isSoftwareGl || forceFullQuality;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -14;
    keyLight.shadow.camera.right = 14;
    keyLight.shadow.camera.top = 22;
    keyLight.shadow.camera.bottom = -4;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 55;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93C5FD', 0.62);
    rimLight.position.set(-12, 16, -12);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#FFFFFF', 0.34);
    fillLight.position.set(6, 8, 18);
    scene.add(fillLight);

    const floorRig = buildVoidGlossyFloor(forceFullQuality ? 768 : isSoftwareGl ? 256 : 512);
    scene.add(floorRig.group);

    const easel = buildEaselStand(!isSoftwareGl || forceFullQuality);
    scene.add(easel.root);

    let mosaicRig: ReturnType<typeof buildAtlasMosaicRig> | null = null;

    const renderFrame = (seconds: number) => {
      const state = choreo.evaluate(seconds);
      if (freeCameraRef.current && !forceFullQuality) {
        controls.update();
        if (rollDegRef.current !== 0) {
          camera.rotateZ(THREE.MathUtils.degToRad(rollDegRef.current));
        }
      } else {
        camera.position.set(state.cameraPos[0], state.cameraPos[1], state.cameraPos[2]);
        camera.fov = state.cameraFov;
        camera.lookAt(state.cameraTarget[0], state.cameraTarget[1], state.cameraTarget[2]);
        camera.updateProjectionMatrix();
        controls.target.set(state.cameraTarget[0], state.cameraTarget[1], state.cameraTarget[2]);
      }

      easel.setTilt(state.easelTiltRad);

      if (mosaicRig) {
        const heroIdx = state.activeHero ? state.activeHero.cubeIndex : -1;
        for (let i = 0; i < mosaicRig.cubes.length; i++) {
          const pose = state.cubes[i];
          const mesh = mosaicRig.cubes[i];
          if (i === heroIdx) {
            mesh.visible = false;
            continue;
          }
          mesh.visible = pose.visible;
          if (!pose.visible) continue;
          mesh.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
          mesh.rotation.set(pose.rot[0], pose.rot[1], pose.rot[2]);
          mesh.scale.setScalar(pose.scale);
        }

        if (state.activeHero) {
          const h = state.activeHero;
          const pose = state.cubes[h.cubeIndex];
          if (lastHeroIndexRef.current !== h.cubeIndex) {
            const gRow = Math.floor(h.cubeIndex / LF_COLS);
            const gCol = h.cubeIndex % LF_COLS;
            mosaicRig.heroRig.setTargetTile(gRow, gCol);
            lastHeroIndexRef.current = h.cubeIndex;
          }
          mosaicRig.heroRig.group.visible = pose.visible;
          mosaicRig.heroRig.group.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
          mosaicRig.heroRig.group.rotation.set(pose.rot[0], pose.rot[1], pose.rot[2]);
          mosaicRig.heroRig.group.scale.setScalar(pose.scale);
          if (h.moveIndex >= h.plan.solveMoves.length) {
            resetCubiesSolved(mosaicRig.heroRig.cubies, CUBIE_SPACING);
          } else {
            applySolvePose(mosaicRig.heroRig.cubies, h.plan, h.moveIndex, h.moveProgress, CUBIE_SPACING);
          }
        } else {
          mosaicRig.heroRig.group.visible = false;
        }
      }

      renderer.render(scene, camera);
    };

    renderNowRef.current = renderFrame;

    loadImageElement(item.imageUrl)
      .then((img) => {
        if (disposed) return;
        const portraitCanvas = drawPortraitCanvas(img, 810, 1440);
        mosaicRig = buildAtlasMosaicRig(portraitCanvas, renderer.capabilities.getMaxAnisotropy(), item.seed);
        easel.boardPivot.add(mosaicRig.group);
        renderFrame(timeRef.current);
        readyRef.current = true;
        setReady(true);
        onReadyRef.current?.(choreo);
      })
      .catch((err) => {
        if (disposed) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load portrait image');
      });

    const ro = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = container.clientWidth || initialW;
      const h = container.clientHeight || initialH;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderFrame(timeRef.current);
    });
    ro.observe(container);

    let lastNow = performance.now();
    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      if (isPlayingRef.current && !forceFullQuality) {
        let next = timeRef.current + dt;
        if (next >= choreo.duration) {
          if (loopRef.current) {
            next = next % choreo.duration;
          } else {
            next = choreo.duration;
            timeRef.current = next;
            renderFrame(next);
            onEndedRef.current?.();
            rafId = requestAnimationFrame(tick);
            return;
          }
        }
        timeRef.current = next;
        renderFrame(next);
      } else if (freeCameraRef.current && !forceFullQuality) {
        renderFrame(timeRef.current);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      mosaicRig?.dispose();
      easel.dispose();
      floorRig.dispose();
      envTex.dispose();
      renderer.dispose();
      rendererRef.current = null;
      readyRef.current = false;
      choreoRef.current = null;
    };
  }, [item.id, item.imageUrl, item.seed, qualityMode, forceFullQuality]);

  return (
    <div
      className={`relative select-none bg-[#030406] ${className}`}
      onClick={() => {
        if (!freeCamera && onTogglePlay) onTogglePlay();
      }}
    >
      <div ref={containerRef} className="h-full w-full" />
      {!ready && !loadError && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#030406]/80 text-xs font-medium text-slate-400">
          Loading 9×16 easel…
        </div>
      )}
      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/90 p-4 text-center text-xs text-rose-400">
          {loadError}
        </div>
      )}
    </div>
  );
});
