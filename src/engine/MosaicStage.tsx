import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { PlayableItem, QualityMode } from '../types/studio';
import {
  buildRubiksCube,
  buildStudioEnvironment,
  buildTrayBox,
  createSharedCubeResources,
  drawCoverSquareCanvas,
  loadImageElement,
  CUBIE_SPACING,
  type RubiksCubeInstance,
} from './rubiksGeometry';
import {
  buildNeonPbrEnvironment,
  buildNeonRubiksCube,
  buildNeonStudioEnvironment,
  buildNeonTrayBox,
  createNeonSharedCubeResources,
  setupNeonLightingRig,
  type NeonSharedCubeResources,
} from './neonStudio';
import { applySolvePose, resetCubiesSolved } from './cubeMath';
import { compileChoreography, type CompiledChoreography } from './choreographies';
import type { CompiledAtlasChoreography } from './longFormChoreography';

export interface MosaicStageHandle {
  setTime: (seconds: number) => void;
  getCanvas: () => HTMLCanvasElement | null;
  getChoreography: () => CompiledChoreography | CompiledAtlasChoreography | null;
  isReady: () => boolean;
  panCamera: (axis: 'x' | 'y' | 'z', delta: number) => void;
  rotateCamera: (axis: 'x' | 'y' | 'z', deltaDeg: number) => void;
  setZoomOffset: (zoomSlider: number) => void;
}

export interface CameraCoords {
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
  rot: [number, number, number]; // [pitchDeg, yawDeg, rollDeg]
  zoomSlider: number; // -100 (zoomed out) .. 0 (default center) .. +100 (zoomed in)
}

interface MosaicStageProps {
  item: PlayableItem;
  timeRef: React.MutableRefObject<number>;
  isPlaying: boolean;
  qualityMode: QualityMode;
  forceFullQuality?: boolean;
  loop?: boolean;
  freeCamera?: boolean;
  onCameraChange?: (coords: CameraCoords) => void;
  onEnded?: () => void;
  onReady?: (choreography: CompiledChoreography) => void;
  onTogglePlay?: () => void;
  className?: string;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const MosaicStage = forwardRef<MosaicStageHandle, MosaicStageProps>(function MosaicStage(
  {
    item,
    timeRef,
    isPlaying,
    qualityMode,
    forceFullQuality = false,
    loop = true,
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
  const readyRef = useRef(false);
  const choreoRef = useRef<CompiledChoreography | null>(null);
  const renderFrameFnRef = useRef<((sec: number) => void) | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const lastCamTargetRef = useRef<[number, number, number]>([0, 0.35, -0.05]);
  const lastEmitMsRef = useRef(0);
  const rollDegRef = useRef(0);
  const baseZoomDistanceRef = useRef(18.6);
  const suppressingZoomSyncRef = useRef(false);
  const isPlayingRef = useRef(isPlaying);
  const qualityRef = useRef(qualityMode);
  const loopRef = useRef(loop);
  const freeCameraRef = useRef(freeCamera);
  const onCameraChangeRef = useRef(onCameraChange);
  const onEndedRef = useRef(onEnded);
  const onReadyRef = useRef(onReady);
  const endedFiredRef = useRef(false);

  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [contextLost, setContextLost] = useState(false);

  isPlayingRef.current = isPlaying;
  qualityRef.current = qualityMode;
  loopRef.current = loop;
  freeCameraRef.current = freeCamera;
  onCameraChangeRef.current = onCameraChange;
  onEndedRef.current = onEnded;
  onReadyRef.current = onReady;

  const computeCoords = (cam: THREE.PerspectiveCamera, controls: OrbitControls): CameraCoords => {
    const offset = new THREE.Vector3().subVectors(cam.position, controls.target);
    const sph = new THREE.Spherical().setFromVector3(offset);
    const pitchDeg = Math.round(90 - THREE.MathUtils.radToDeg(sph.phi));
    const yawDeg = Math.round(THREE.MathUtils.radToDeg(sph.theta));
    const rollDeg = Math.round(rollDegRef.current);
    const baseDist = Math.max(0.1, baseZoomDistanceRef.current);
    const ratio = Math.max(0.25, Math.min(4.0, offset.length() / baseDist));
    const slider = Math.max(-100, Math.min(100, Math.round((-Math.log(ratio) / Math.log(2.2)) * 100)));

    return {
      pos: [
        Number(cam.position.x.toFixed(2)),
        Number(cam.position.y.toFixed(2)),
        Number(cam.position.z.toFixed(2)),
      ],
      target: [
        Number(controls.target.x.toFixed(2)),
        Number(controls.target.y.toFixed(2)),
        Number(controls.target.z.toFixed(2)),
      ],
      fov: Number(cam.fov.toFixed(1)),
      rot: [pitchDeg, yawDeg, rollDeg],
      zoomSlider: slider,
    };
  };

  // Toggle OrbitControls live without tearing down WebGL context or losing paused frame
  useEffect(() => {
    const controls = controlsRef.current;
    const cam = cameraRef.current;
    if (!controls || !cam) return;
    controls.enabled = freeCamera;
    if (freeCamera) {
      const [tx, ty, tz] = lastCamTargetRef.current;
      controls.target.set(tx, ty, tz);
      rollDegRef.current = 0;
      controls.update();
      baseZoomDistanceRef.current = Math.max(0.5, cam.position.distanceTo(controls.target));
      onCameraChangeRef.current?.(computeCoords(cam, controls));
    } else {
      rollDegRef.current = 0;
      if (readyRef.current && renderFrameFnRef.current) {
        renderFrameFnRef.current(timeRef.current);
      }
    }
  }, [freeCamera, timeRef]);

  useImperativeHandle(ref, () => ({
    setTime: (seconds: number) => {
      timeRef.current = seconds;
      if (renderFrameFnRef.current) {
        renderFrameFnRef.current(seconds);
      }
    },
    getCanvas: () => rendererRef.current?.domElement ?? null,
    getChoreography: () => choreoRef.current,
    isReady: () => readyRef.current,
    panCamera: (axis, delta) => {
      const cam = cameraRef.current;
      const controls = controlsRef.current;
      if (!cam || !controls) return;
      cam.position[axis] += delta;
      controls.target[axis] += delta;
      controls.update();
      if (rollDegRef.current !== 0) {
        cam.rotateZ(THREE.MathUtils.degToRad(rollDegRef.current));
      }
      if (readyRef.current && renderFrameFnRef.current) {
        renderFrameFnRef.current(timeRef.current);
      }
      onCameraChangeRef.current?.(computeCoords(cam, controls));
    },
    rotateCamera: (axis, deltaDeg) => {
      const cam = cameraRef.current;
      const controls = controlsRef.current;
      if (!cam || !controls) return;
      if (axis === 'z') {
        let nextRoll = rollDegRef.current + deltaDeg;
        if (nextRoll > 180) nextRoll -= 360;
        if (nextRoll < -180) nextRoll += 360;
        rollDegRef.current = nextRoll;
      } else {
        const offset = new THREE.Vector3().subVectors(cam.position, controls.target);
        const sph = new THREE.Spherical().setFromVector3(offset);
        const deltaRad = THREE.MathUtils.degToRad(deltaDeg);
        if (axis === 'x') {
          sph.phi = Math.max(0.04, Math.min(Math.PI - 0.04, sph.phi - deltaRad));
        } else {
          sph.theta += deltaRad;
        }
        offset.setFromSpherical(sph);
        cam.position.copy(controls.target).add(offset);
      }
      controls.update();
      if (rollDegRef.current !== 0) {
        cam.rotateZ(THREE.MathUtils.degToRad(rollDegRef.current));
      }
      if (readyRef.current && renderFrameFnRef.current) {
        renderFrameFnRef.current(timeRef.current);
      }
      onCameraChangeRef.current?.(computeCoords(cam, controls));
    },
    setZoomOffset: (zoomSlider) => {
      const cam = cameraRef.current;
      const controls = controlsRef.current;
      if (!cam || !controls) return;
      const clamped = Math.max(-100, Math.min(100, zoomSlider));
      const factor = Math.pow(2.2, -clamped / 100);
      const nextDist = Math.max(
        controls.minDistance,
        Math.min(controls.maxDistance, baseZoomDistanceRef.current * factor)
      );
      const offset = new THREE.Vector3().subVectors(cam.position, controls.target);
      if (offset.lengthSq() < 1e-6) {
        offset.set(0, 1, 0);
      }
      offset.setLength(nextDist);
      suppressingZoomSyncRef.current = true;
      cam.position.copy(controls.target).add(offset);
      controls.update();
      if (rollDegRef.current !== 0) {
        cam.rotateZ(THREE.MathUtils.degToRad(rollDegRef.current));
      }
      suppressingZoomSyncRef.current = false;
      if (readyRef.current && renderFrameFnRef.current) {
        renderFrameFnRef.current(timeRef.current);
      }
      const next = computeCoords(cam, controls);
      next.zoomSlider = clamped;
      onCameraChangeRef.current?.(next);
    },
  }));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let rafId = 0;
    let timerId = 0;
    const isSoftwareGl = detectSoftwareGl();

    setLoadState('loading');
    readyRef.current = false;

    const choreography = compileChoreography(item.templateId, item.seed);
    choreoRef.current = choreography;

    const isNeon = item.templateId === 'neon';

    const scene = new THREE.Scene();
    // Deep open void visible straight through the cut-out trapdoor hole in the studio floor
    // (Neon uses a solid seamless sweep matching its backdrop top color)
    scene.background = new THREE.Color(isNeon ? item.backdrop.topHex : '#04060A');

    const width = container.clientWidth || 360;
    const height = container.clientHeight || 640;

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 140);
    camera.position.set(0, 16.7, 8.2);
    camera.lookAt(0, 0.35, -0.05);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: forceFullQuality ? true : !isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: forceFullQuality,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isNeon ? 1.0 : 0.86;

    const computePixelRatio = () => {
      if (forceFullQuality) return 1;
      if (isSoftwareGl) return 1;
      if (qualityRef.current === 'ultra-smooth') return Math.min(window.devicePixelRatio || 1, 1.15);
      return Math.min(window.devicePixelRatio || 1, 2);
    };

    renderer.setPixelRatio(computePixelRatio());
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    const allowShadows = forceFullQuality ? true : !isSoftwareGl && qualityMode === 'live-3d';
    renderer.shadowMap.enabled = allowShadows;
    renderer.shadowMap.type = isNeon ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = !forceFullQuality && freeCameraRef.current;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.minDistance = 2.0;
    controls.maxDistance = 42.0;
    controls.target.set(0, 0.35, -0.05);
    controlsRef.current = controls;

    const emitCameraCoords = (force = false) => {
      if (suppressingZoomSyncRef.current) return;
      const now = performance.now();
      if (!force && now - lastEmitMsRef.current < 40) return;
      lastEmitMsRef.current = now;
      onCameraChangeRef.current?.(computeCoords(camera, controls));
    };
    const onControlsChange = () => {
      if (freeCameraRef.current && !suppressingZoomSyncRef.current) {
        emitCameraCoords(false);
      }
    };
    controls.addEventListener('change', onControlsChange);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Environment reflection (Neon gets custom studio softbox PMREM; other templates keep RoomEnvironment unchanged)
    let envTex: THREE.Texture;
    let neonLightingRig: { dispose: () => void } | null = null;
    if (isNeon) {
      envTex = buildNeonPbrEnvironment(renderer);
      scene.environment = envTex;
      scene.environmentIntensity = 0.72;
      neonLightingRig = setupNeonLightingRig(scene, allowShadows, isSoftwareGl);
    } else {
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.48;
      pmremGenerator.dispose();

      // Calibrated overhead studio lighting (rich contrast, never blown out)
      const hemi = new THREE.HemisphereLight('#E2E8F0', '#475569', 0.55);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight('#FFFBF2', 1.32);
      keyLight.position.set(5.2, 9.8, 4.6);
      keyLight.castShadow = allowShadows;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.radius = 4;
      keyLight.shadow.camera.left = -7.0;
      keyLight.shadow.camera.right = 7.0;
      keyLight.shadow.camera.top = 7.0;
      keyLight.shadow.camera.bottom = -7.0;
      keyLight.shadow.camera.near = 2;
      keyLight.shadow.camera.far = 28;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.025;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#DCEBFF', 0.46);
      rimLight.position.set(-4.5, 6.2, -5.0);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight('#FFFFFF', 0.28);
      fillLight.position.set(4.5, 4.0, 6.5);
      scene.add(fillLight);
    }

    // Studio cyclorama backdrop (Neon gets seamless matte-satin sweep + soft AO; others keep original glossy mirror sweep)
    const studioEnv = isNeon
      ? buildNeonStudioEnvironment(item.backdrop)
      : buildStudioEnvironment(item.backdrop, {
          reflectorSize: forceFullQuality ? 768 : isSoftwareGl ? 384 : 512,
        });
    scene.add(studioEnv.group);

    // Tray box seated flush at y = 0 (Neon gets dark satin molded charcoal + interior AO)
    const tray = isNeon ? buildNeonTrayBox(allowShadows) : buildTrayBox(allowShadows);
    // Rotate Prism's tray 90° so the LEFT and RIGHT trapdoor flaps swing downward
    if (item.templateId === 'prism') {
      tray.group.rotation.y = Math.PI / 2;
    }
    scene.add(tray.group);

    // Mosaic container (scales uniformly into center in Everest/Swiss/Neon; drops through in Prism)
    const mosaicGroup = new THREE.Group();
    scene.add(mosaicGroup);

    const shared = isNeon ? createNeonSharedCubeResources() : createSharedCubeResources();
    const cubes: RubiksCubeInstance[] = [];
    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const applyFrame = (seconds: number) => {
      const state = choreography.evaluate(seconds);
      lastCamTargetRef.current = state.cameraTarget;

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

      tray.setTrapdoorOpen(state.trapdoorOpen);
      const baseRefl = item.backdrop.reflectiveFloor ? 0.84 : 0.71;
      studioEnv.setReflectionStrength(baseRefl * (1 - state.trapdoorOpen * 0.24));

      mosaicGroup.visible = state.mosaicVisible;
      mosaicGroup.scale.setScalar(state.mosaicScale);
      mosaicGroup.position.set(0, state.mosaicOffsetY, 0);

      for (let i = 0; i < cubes.length; i++) {
        const pose = state.cubes[i];
        const cube = cubes[i];
        cube.group.visible = pose.visible;
        if (!pose.visible) continue;
        cube.group.position.set(pose.pos[0], pose.pos[1], pose.pos[2]);
        cube.group.rotation.set(pose.rot[0], pose.rot[1], pose.rot[2]);
        cube.group.scale.setScalar(pose.scale);
      }

      // Apply authentic 3x3x3 Rubik's Cube slice rotation on center cube (row=2, col=2 => index 12)
      const centerCube = cubes[12];
      if (centerCube) {
        if (state.centerSolve.active) {
          applySolvePose(
            centerCube.cubies,
            choreography.solvePlan,
            state.centerSolve.moveIndex,
            state.centerSolve.moveProgress,
            CUBIE_SPACING
          );
        } else {
          resetCubiesSolved(centerCube.cubies, CUBIE_SPACING);
        }
      }

      renderer.render(scene, camera);
    };

    renderFrameFnRef.current = applyFrame;

    // Resize observer keeps aspect crisp across portrait/horizontal/fullscreen transitions
    const handleResize = () => {
      if (!container || cancelled) return;
      const w = container.clientWidth || 360;
      const h = container.clientHeight || 640;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(computePixelRatio());
      renderer.setSize(w, h, false);
      if (readyRef.current) {
        applyFrame(timeRef.current);
      }
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Load artwork image & construct the 25 high-fidelity 3x3x3 cubes
    loadImageElement(item.imageUrl)
      .then((img) => {
        if (cancelled) return;
        const baseCanvas = drawCoverSquareCanvas(img, 960);

        for (let row = 0; row < 5; row++) {
          for (let col = 0; col < 5; col++) {
            const cube = isNeon
              ? buildNeonRubiksCube(
                  shared as NeonSharedCubeResources,
                  row,
                  col,
                  baseCanvas,
                  maxAniso,
                  allowShadows,
                  item.seed
                )
              : buildRubiksCube(
                  shared,
                  row,
                  col,
                  baseCanvas,
                  maxAniso,
                  allowShadows,
                  item.seed
                );
            mosaicGroup.add(cube.group);
            cubes.push(cube);
          }
        }

        // Pre-warm shaders on GPU
        if (!isSoftwareGl && !forceFullQuality) {
          renderer.compile(scene, camera);
        }

        readyRef.current = true;
        setLoadState('ready');
        applyFrame(timeRef.current);
        if (freeCameraRef.current && !forceFullQuality) {
          emitCameraCoords(true);
        }
        onReadyRef.current?.(choreography);

        // If forceFullQuality (headless MP4 export), export script drives frames via setTime()
        if (forceFullQuality) return;

        const afterDraw = (cb: () => void) => {
          const gl = renderer.getContext() as WebGL2RenderingContext;
          if (!gl || !gl.fenceSync) {
            timerId = window.setTimeout(cb, 80);
            return;
          }
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (cancelled) return;
            const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
            if (status === gl.UNSIGNALED) {
              timerId = window.setTimeout(poll, 6);
            } else {
              if (sync) gl.deleteSync(sync);
              timerId = window.setTimeout(cb, 75);
            }
          };
          timerId = window.setTimeout(poll, 6);
        };

        let lastPerf = performance.now();
        const tick = () => {
          if (cancelled) return;
          const now = performance.now();
          const dt = Math.min(0.08, (now - lastPerf) / 1000);
          lastPerf = now;

          if (isPlayingRef.current) {
            const nextT = timeRef.current + dt;
            if (nextT >= choreography.duration) {
              if (loopRef.current) {
                timeRef.current = nextT % choreography.duration;
                endedFiredRef.current = false;
              } else {
                timeRef.current = choreography.duration;
                if (!endedFiredRef.current) {
                  endedFiredRef.current = true;
                  onEndedRef.current?.();
                }
              }
            } else {
              timeRef.current = nextT;
              endedFiredRef.current = false;
            }
          }
          applyFrame(timeRef.current);

          if (isSoftwareGl) {
            afterDraw(tick);
          } else {
            rafId = requestAnimationFrame(tick);
          }
        };

        if (isSoftwareGl) {
          afterDraw(tick);
        } else {
          rafId = requestAnimationFrame(tick);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadState('error');
      });

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', onControlsChange);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      cubes.forEach((c) => c.dispose());
      shared.dispose();
      tray.dispose();
      studioEnv.dispose();
      neonLightingRig?.dispose();
      envTex.dispose();
      renderer.dispose();
      controlsRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      renderFrameFnRef.current = null;
      readyRef.current = false;
    };
  }, [item.id, item.templateId, item.imageUrl, item.seed, item.backdrop.topHex, item.backdrop.bottomHex, item.backdrop.reflectiveFloor, qualityMode, forceFullQuality]);

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{ background: `linear-gradient(180deg, ${item.backdrop.topHex} 0%, ${item.backdrop.bottomHex} 100%)` }}
    >
      {/* Isolated WebGL canvas mount */}
      <div ref={containerRef} className="w-full h-full" />

      {/* Subtle loading state only before frame 0 arrives */}
      {loadState === 'loading' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#07090F]/35">
          <div className="h-7 w-7 rounded-full border-2 border-white/25 border-t-[#FACC15] animate-spin" />
        </div>
      )}

      {loadState === 'error' && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0B0F19] p-6 text-center">
          <p className="text-sm text-slate-300">Unable to load artwork image for 3D mosaic.</p>
        </div>
      )}

      {contextLost && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0B0F19]/90 p-6 text-center">
          <p className="text-sm text-slate-300">Graphics context paused. Waiting to restore...</p>
        </div>
      )}

      {/* Invisible tap-to-play/pause target — hidden when Camera Free Mode is active so drag/zoom works */}
      {onTogglePlay && !forceFullQuality && !freeCamera && (
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause video preview' : 'Play video preview'}
          className="absolute inset-0 z-10 cursor-pointer bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#38BDF8]"
        />
      )}
    </div>
  );
});
