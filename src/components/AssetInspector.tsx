import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CUBIE_SPACING,
  buildRubiksCube,
  buildStudioEnvironment,
  buildTrayBox,
  createSharedCubeResources,
  drawCoverSquareCanvas,
  loadImageElement,
} from '../engine/rubiksGeometry';
import type { StudioBackdrop } from '../types/studio';

interface AssetInspectorProps {
  assetKind: 'mosaic' | 'tray' | 'studio';
  trapdoor?: number;
  onTrapdoorChange?: (value: number) => void;
}

const STUDIO_PRESETS: StudioBackdrop[] = [
  { name: 'Studio Yellow', topHex: '#C8A20E', bottomHex: '#E5C11B', reflectiveFloor: false },
  { name: 'Glossy Black', topHex: '#0F1218', bottomHex: '#1E2430', reflectiveFloor: true },
  { name: 'Studio Red', topHex: '#7A1818', bottomHex: '#A82424', reflectiveFloor: false },
  { name: 'Studio White', topHex: '#B8C0CA', bottomHex: '#D8DEE6', reflectiveFloor: false },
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

  const trapdoor = controlledTrapdoor ?? localTrapdoor;
  const setTrapdoor = (val: number) => {
    setLocalTrapdoor(val);
    onTrapdoorChange?.(val);
  };

  const explodeRef = useRef(explode);
  const trapdoorRef = useRef(trapdoor);
  const presetRef = useRef(STUDIO_PRESETS[presetIdx]);
  const updateSceneRef = useRef<(() => void) | null>(null);

  explodeRef.current = explode;
  trapdoorRef.current = trapdoor;
  presetRef.current = STUDIO_PRESETS[presetIdx];

  useEffect(() => {
    updateSceneRef.current?.();
  }, [explode, trapdoor, presetIdx]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    let cancelled = false;
    let rafId = 0;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(assetKind === 'studio' ? '#04060A' : '#0D1321');

    const w = el.clientWidth || 340;
    const h = el.clientHeight || 260;

    const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 140);
    if (assetKind === 'mosaic') camera.position.set(2.05, 1.85, 2.35);
    else if (assetKind === 'tray') camera.position.set(4.8, 3.8, 6.8);
    else camera.position.set(0, 5.2, 13.5);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.86;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';

    el.innerHTML = '';
    el.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.44;
    pmrem.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = assetKind === 'mosaic' ? 1.5 : 4.2;
    controls.maxDistance = assetKind === 'mosaic' ? 5.5 : 22;
    controls.target.set(0, assetKind === 'tray' ? 0.15 : 0.35, 0);
    controls.update();

    const hemi = new THREE.HemisphereLight('#E2E8F0', '#334155', 0.56);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#FFFBF2', 1.25);
    key.position.set(4, 10, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#93C5FD', 0.48);
    rim.position.set(-5, 4, -5);
    scene.add(rim);

    let disposeSpecific = () => {};

    if (assetKind === 'mosaic') {
      const shared = createSharedCubeResources();
      let cubeObj: ReturnType<typeof buildRubiksCube> | null = null;
      const basePositions: THREE.Vector3[] = [];

      loadImageElement('/mockups/minions.jpg').then((img) => {
        if (cancelled) return;
        const canvas = drawCoverSquareCanvas(img, 480);
        cubeObj = buildRubiksCube(shared, 2, 2, canvas, 4, false, 40821);
        // Scale down slightly to inspect center single 3x3x3 cube anatomy clearly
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
      const tray = buildTrayBox(false);
      tray.group.position.y = -0.15;
      scene.add(tray.group);

      const applyUpdates = () => {
        tray.setTrapdoorOpen(trapdoorRef.current);
      };
      applyUpdates();
      updateSceneRef.current = applyUpdates;
      disposeSpecific = () => tray.dispose();
    } else {
      const env = buildStudioEnvironment(presetRef.current);
      scene.add(env.group);
      const tray = buildTrayBox(false);
      scene.add(tray.group);

      const applyUpdates = () => {
        const p = presetRef.current;
        scene.background = new THREE.Color('#04060A');
        env.updateBackdrop(p);
        tray.setTrapdoorOpen(trapdoorRef.current);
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
    </div>
  );
}
