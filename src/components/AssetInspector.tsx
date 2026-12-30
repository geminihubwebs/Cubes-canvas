import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  drawCoverSquareCanvas,
  loadImageElement,
} from '../engine/rubiksGeometry';
import {
  buildNeonPbrEnvironment,
  buildNeonRubiksCube,
  buildNeonStudioEnvironment,
  buildNeonTrayBox,
  createNeonSharedCubeResources,
  setupNeonLightingRig,
} from '../engine/neonStudio';
import {
  buildAtlasEaselBoard,
  buildAtlasPbrEnvironment,
  buildAtlasStudioEnvironment,
  buildLaptopRiserStand,
  setupAtlasLightingRig,
} from '../engine/longFormEngine';
import { LF_REST_TILT_DEG } from '../engine/longFormChoreography';
import type { StudioBackdrop } from '../types/studio';

interface AssetInspectorProps {
  assetKind: 'mosaic' | 'tray' | 'studio' | 'atlas-stand' | 'atlas-easel' | 'atlas-studio';
  trapdoor?: number;
  onTrapdoorChange?: (value: number) => void;
}

const STUDIO_PRESETS: StudioBackdrop[] = [
  { name: 'Studio Yellow', topHex: '#C8A20E', bottomHex: '#E5C11B', reflectiveFloor: false },
  { name: 'Glossy Black', topHex: '#0F1218', bottomHex: '#1E2430', reflectiveFloor: true },
  { name: 'Studio Red', topHex: '#7A1818', bottomHex: '#A82424', reflectiveFloor: false },
  { name: 'Studio White', topHex: '#B8C0CA', bottomHex: '#D8DEE6', reflectiveFloor: false },
];

const ATLAS_STUDIO_PRESETS: StudioBackdrop[] = [
  { name: 'Iron Man Red', topHex: '#4A0909', bottomHex: '#721111', reflectiveFloor: true },
  { name: 'Studio Yellow', topHex: '#B8920C', bottomHex: '#E0BC1A', reflectiveFloor: true },
  { name: 'Studio Slate', topHex: '#1E293B', bottomHex: '#334155', reflectiveFloor: true },
  { name: 'Emerald Dark', topHex: '#132F25', bottomHex: '#205545', reflectiveFloor: true },
  { name: 'Studio White', topHex: '#B8C0CA', bottomHex: '#D8DEE6', reflectiveFloor: true },
];

export function AssetInspector({
  assetKind,
  trapdoor: controlledTrapdoor,
  onTrapdoorChange,
}: AssetInspectorProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [explode, setExplode] = useState(0);
  const [localTrapdoor, setLocalTrapdoor] = useState(0.35);
  const [presetIdx, setPresetIdx] = useState(1);
  const [atlasPresetIdx, setAtlasPresetIdx] = useState(0);
  const [standTiltDeg, setStandTiltDeg] = useState(LF_REST_TILT_DEG);
  const [mountOnStand, setMountOnStand] = useState(true);

  const trapdoor = controlledTrapdoor ?? localTrapdoor;
  const setTrapdoor = (val: number) => {
    setLocalTrapdoor(val);
    onTrapdoorChange?.(val);
  };

  const explodeRef = useRef(explode);
  const trapdoorRef = useRef(trapdoor);
  const presetRef = useRef(STUDIO_PRESETS[presetIdx]);
  const atlasPresetRef = useRef(ATLAS_STUDIO_PRESETS[atlasPresetIdx]);
  const standTiltRef = useRef(standTiltDeg);
  const mountOnStandRef = useRef(mountOnStand);
  const updateSceneRef = useRef<(() => void) | null>(null);

  explodeRef.current = explode;
  trapdoorRef.current = trapdoor;
  presetRef.current = STUDIO_PRESETS[presetIdx];
  atlasPresetRef.current = ATLAS_STUDIO_PRESETS[atlasPresetIdx];
  standTiltRef.current = standTiltDeg;
  mountOnStandRef.current = mountOnStand;

  useEffect(() => {
    updateSceneRef.current?.();
  }, [explode, trapdoor, presetIdx, atlasPresetIdx, standTiltDeg, mountOnStand]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let cancelled = false;
    let rafId = 0;

    const isAtlasAsset =
      assetKind === 'atlas-stand' || assetKind === 'atlas-easel' || assetKind === 'atlas-studio';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(
      assetKind === 'atlas-studio'
        ? '#000000'
        : assetKind === 'studio'
          ? '#04060A'
          : '#0D1321'
    );

    const w = el.clientWidth || 340;
    const h = el.clientHeight || 260;

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, assetKind === 'atlas-studio' ? 25000 : 220);
    if (assetKind === 'mosaic') camera.position.set(2.05, 1.85, 2.35);
    else if (assetKind === 'tray') camera.position.set(4.8, 3.8, 6.8);
    else if (assetKind === 'atlas-stand') camera.position.set(10.5, 6.8, 12.2);
    else if (assetKind === 'atlas-easel') camera.position.set(14.5, 15.0, 29.0);
    else if (assetKind === 'atlas-studio') camera.position.set(18.0, 12.5, 34.0);
    else camera.position.set(0, 5.2, 13.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const glVendor = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /swiftshader|llvmpipe|software/i.test(glVendor);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = isAtlasAsset ? 0.94 : 1.0;
    renderer.shadowMap.enabled = !isAtlasAsset;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    // Photorealistic softbox PMREM + calibrated 3-point photographic lighting matching live scenes
    let envTex: THREE.Texture;
    let disposeLights = () => {};
    if (isAtlasAsset) {
      envTex = buildAtlasPbrEnvironment(renderer);
      scene.environment = envTex;
      scene.environmentIntensity = 0.44;
      const atlasLights = setupAtlasLightingRig(scene);
      disposeLights = () => atlasLights.dispose();
    } else {
      envTex = buildNeonPbrEnvironment(renderer);
      scene.environment = envTex;
      scene.environmentIntensity = 0.72;
      const studioLights = setupNeonLightingRig(scene, !isSoftwareGl, isSoftwareGl);
      disposeLights = () => studioLights.dispose();
    }

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance =
      assetKind === 'mosaic' ? 1.5 : isAtlasAsset ? 6.0 : 4.2;
    controls.maxDistance =
      assetKind === 'mosaic' ? 5.5 : assetKind === 'atlas-studio' ? 72 : isAtlasAsset ? 48 : 22;
    if (assetKind === 'atlas-stand') controls.target.set(0, 2.7, -1.2);
    else if (assetKind === 'atlas-easel') controls.target.set(0, 10.5, -1.0);
    else if (assetKind === 'atlas-studio') controls.target.set(0, 7.5, -1.5);
    else controls.target.set(0, assetKind === 'tray' ? 0.15 : 0.35, 0);
    controls.update();

    let disposeSpecific = () => {};

    if (assetKind === 'mosaic') {
      const shared = createNeonSharedCubeResources();
      let cubeObj: ReturnType<typeof buildNeonRubiksCube> | null = null;
      const basePositions: THREE.Vector3[] = [];
      const maxAniso = renderer.capabilities.getMaxAnisotropy();

      loadImageElement('/mockups/minions.jpg').then((img) => {
        if (cancelled) return;
        const canvas = drawCoverSquareCanvas(img, 960);
        cubeObj = buildNeonRubiksCube(shared, 2, 2, canvas, maxAniso, false, 40821, 160);
        cubeObj.group.scale.setScalar(1.0);
        cubeObj.cubies.forEach((c) => basePositions.push(c.position.clone()));
        scene.add(cubeObj.group);
        applyUpdates();
      });

      const applyUpdates = () => {
        if (!cubeObj) return;
        const mult = 1 + explodeRef.current * 0.52;
        cubeObj.cubies.forEach((c, i) => {
          const base = basePositions[i];
          if (base) {
            c.position.set(base.x * mult, base.y * mult, base.z * mult);
          }
        });
      };
      updateSceneRef.current = applyUpdates;

      disposeSpecific = () => {
        cubeObj?.dispose();
        shared.dispose();
      };
    } else if (assetKind === 'tray') {
      const tray = buildNeonTrayBox(!isSoftwareGl);
      tray.group.position.y = -0.15;
      scene.add(tray.group);

      const applyUpdates = () => {
        tray.setTrapdoorOpen(trapdoorRef.current);
      };
      applyUpdates();
      updateSceneRef.current = applyUpdates;
      disposeSpecific = () => tray.dispose();
    } else if (assetKind === 'atlas-stand') {
      const stand = buildLaptopRiserStand();
      scene.add(stand.root);

      const floorGeo = new THREE.PlaneGeometry(36, 36);
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = new THREE.MeshStandardMaterial({
        color: '#192233',
        roughness: 0.45,
        metalness: 0.1,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.y = -0.01;
      scene.add(floorMesh);

      const applyUpdates = () => {
        stand.setTilt((standTiltRef.current * Math.PI) / 180);
      };
      applyUpdates();
      updateSceneRef.current = applyUpdates;
      disposeSpecific = () => {
        stand.dispose();
        floorGeo.dispose();
        floorMat.dispose();
      };
    } else if (assetKind === 'atlas-easel') {
      const stand = buildLaptopRiserStand();
      const easel = buildAtlasEaselBoard();
      scene.add(stand.root);

      const floorGeo = new THREE.PlaneGeometry(42, 42);
      floorGeo.rotateX(-Math.PI / 2);
      const floorMat = new THREE.MeshStandardMaterial({
        color: '#192233',
        roughness: 0.45,
        metalness: 0.1,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.position.y = -0.01;
      scene.add(floorMesh);

      const applyUpdates = () => {
        stand.setTilt((standTiltRef.current * Math.PI) / 180);
        if (mountOnStandRef.current) {
          stand.root.visible = true;
          if (easel.group.parent !== stand.boardMount) {
            stand.boardMount.add(easel.group);
          }
          easel.group.position.set(0, 0, 0);
        } else {
          stand.root.visible = false;
          if (easel.group.parent !== scene) {
            scene.add(easel.group);
          }
          easel.group.position.set(0, 2.2, 0);
        }
      };
      applyUpdates();
      updateSceneRef.current = applyUpdates;
      disposeSpecific = () => {
        easel.dispose();
        stand.dispose();
        floorGeo.dispose();
        floorMat.dispose();
      };
    } else if (assetKind === 'atlas-studio') {
      const env = buildAtlasStudioEnvironment(atlasPresetRef.current);
      scene.add(env.group);
      const stand = buildLaptopRiserStand(atlasPresetRef.current);
      const easel = buildAtlasEaselBoard();
      stand.boardMount.add(easel.group);
      stand.setTilt((LF_REST_TILT_DEG * Math.PI) / 180);
      scene.add(stand.root);

      const applyUpdates = () => {
        const p = atlasPresetRef.current;
        scene.background = new THREE.Color('#000000');
        env.updateBackdrop(p);
        stand.setBackdropColor(p);
      };
      applyUpdates();
      updateSceneRef.current = applyUpdates;
      disposeSpecific = () => {
        easel.dispose();
        stand.dispose();
        env.dispose();
      };
    } else {
      const env = buildNeonStudioEnvironment(presetRef.current, { withTrapdoorCutout: true });
      scene.add(env.group);
      const tray = buildNeonTrayBox(!isSoftwareGl);
      scene.add(tray.group);

      const applyUpdates = () => {
        const p = presetRef.current;
        scene.background = new THREE.Color('#04060A');
        env.updateBackdrop(p);
        tray.setTrapdoorOpen(trapdoorRef.current);
        env.setTrapdoorFade(trapdoorRef.current);
      };
      applyUpdates();
      updateSceneRef.current = applyUpdates;
      disposeSpecific = () => {
        env.dispose();
        tray.dispose();
      };
    }

    const onResize = () => {
      if (cancelled || !el) return;
      const nw = el.clientWidth || 340;
      const nh = el.clientHeight || 260;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh, false);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);

    const animate = () => {
      if (cancelled) return;
      controls.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      disposeSpecific();
      disposeLights();
      envTex.dispose();
      renderer.dispose();
      updateSceneRef.current = null;
    };
  }, [assetKind]);

  return (
    <div className="space-y-3">
      <div className="relative h-64 w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0D1321]">
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
        <div className="pointer-events-none absolute bottom-2.5 right-3 text-[11px] text-slate-300/80">
          Drag to orbit · Scroll to zoom
        </div>
      </div>

      {assetKind === 'mosaic' && (
        <div className="flex items-center gap-3 px-1">
          <span className="text-xs font-medium text-slate-300 whitespace-nowrap">Anatomy Explode</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={explode}
            onChange={(e) => setExplode(parseFloat(e.target.value))}
            className="studio-slider flex-1"
            aria-label="Explode 3x3x3 cube anatomy"
          />
          <span className="w-10 text-right font-mono text-xs tabular-nums text-[#FACC15]">
            {Math.round(explode * 100)}%
          </span>
        </div>
      )}

      {assetKind === 'tray' && (
        <div className="flex items-center gap-3 px-1">
          <span className="text-xs font-medium text-slate-300 whitespace-nowrap">Trapdoor Flaps</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={trapdoor}
            onChange={(e) => setTrapdoor(parseFloat(e.target.value))}
            className="studio-slider flex-1"
            aria-label="Open or close bottom trapdoor flaps"
          />
          <span className="w-10 text-right font-mono text-xs tabular-nums text-[#38BDF8]">
            {Math.round(trapdoor * 100)}%
          </span>
        </div>
      )}

      {assetKind === 'studio' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 px-1">
            {STUDIO_PRESETS.map((p, idx) => (
              <button
                key={p.name}
                type="button"
                onClick={() => setPresetIdx(idx)}
                className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  presetIdx === idx
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <span
                  className="h-3 w-3 rounded-full border border-white/25"
                  style={{ background: `linear-gradient(135deg, ${p.topHex}, ${p.bottomHex})` }}
                />
                {p.name}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3 px-1">
            <span className="text-xs font-medium text-slate-300 whitespace-nowrap">Trapdoor Flaps</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={trapdoor}
              onChange={(e) => setTrapdoor(parseFloat(e.target.value))}
              className="studio-slider flex-1"
              aria-label="Open or close trapdoor over studio floor void"
            />
            <span className="w-10 text-right font-mono text-xs tabular-nums text-[#38BDF8]">
              {Math.round(trapdoor * 100)}%
            </span>
          </div>
        </div>
      )}

      {assetKind === 'atlas-stand' && (
        <div className="flex items-center gap-3 px-1">
          <span className="text-xs font-medium text-slate-300 whitespace-nowrap">Deck Tilt</span>
          <input
            type="range"
            min={0}
            max={24}
            step={0.5}
            value={standTiltDeg}
            onChange={(e) => setStandTiltDeg(parseFloat(e.target.value))}
            className="studio-slider flex-1"
            aria-label="Tilt the laptop riser stand cradle deck"
          />
          <span className="w-12 text-right font-mono text-xs tabular-nums text-[#FACC15]">
            {standTiltDeg.toFixed(1)}°
          </span>
        </div>
      )}

      {assetKind === 'atlas-easel' && (
        <div className="space-y-2.5 px-1">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMountOnStand(true)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mountOnStand ? 'bg-[#FACC15] text-[#07090F]' : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              Mounted on Stand
            </button>
            <button
              type="button"
              onClick={() => setMountOnStand(false)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                !mountOnStand ? 'bg-[#2563EB] text-white' : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              Solo Easel Board
            </button>
          </div>
          {mountOnStand && (
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-slate-300 whitespace-nowrap">Board Tilt</span>
              <input
                type="range"
                min={0}
                max={24}
                step={0.5}
                value={standTiltDeg}
                onChange={(e) => setStandTiltDeg(parseFloat(e.target.value))}
                className="studio-slider flex-1"
                aria-label="Tilt easel mounted on laptop riser stand"
              />
              <span className="w-12 text-right font-mono text-xs tabular-nums text-[#FACC15]">
                {standTiltDeg.toFixed(1)}°
              </span>
            </div>
          )}
        </div>
      )}

      {assetKind === 'atlas-studio' && (
        <div className="flex flex-wrap gap-2 px-1">
          {ATLAS_STUDIO_PRESETS.map((p, idx) => (
            <button
              key={p.name}
              type="button"
              onClick={() => setAtlasPresetIdx(idx)}
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                atlasPresetIdx === idx
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10'
              }`}
            >
              <span
                className="h-3 w-3 rounded-full border border-white/25"
                style={{ background: `linear-gradient(135deg, ${p.topHex}, ${p.bottomHex})` }}
              />
              {p.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
