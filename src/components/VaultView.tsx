import { useRef, useState } from 'react';
import {
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Home,
  Image as ImageIcon,
  Layers,
  Minus,
  Pause,
  Play,
  Plus,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { TEMPLATES, templateToPlayable } from '../templates';
import { PROJECTS } from '../projects';
import { DEFAULT_TEMPLATE_CAMERAS } from '../engine/defaultCameras';
import { MosaicStage, type CameraCoords, type MosaicStageHandle } from '../engine/MosaicStage';
import { LongFormStage } from '../engine/LongFormStage';
import { AssetInspector } from './AssetInspector';
import type { PlayableItem, QualityMode, TemplateFormat, TemplateSpec, VaultTab } from '../types/studio';

interface VaultViewProps {
  activeVaultTab: VaultTab;
  onVaultTabChange: (tab: VaultTab) => void;
  qualityMode: QualityMode;
  onOpenInActive: (item: PlayableItem) => void;
  onNavigate: (path: string) => void;
}

/** Smooth animated collapsible details block using CSS grid-rows transition */
function CollapsibleDetails({
  open,
  onToggle,
  label,
  children,
}: {
  open: boolean;
  onToggle: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-white/8 pt-2.5">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between py-1 text-left text-xs font-medium text-slate-400 transition-colors hover:text-white cursor-pointer"
      >
        <span>{label}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 transition-transform duration-300 ease-out ${
            open ? 'rotate-180 text-[#FACC15]' : 'rotate-0 text-slate-400'
          }`}
        />
      </button>
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="pt-2 pb-1">{children}</div>
        </div>
      </div>
    </div>
  );
}

function TemplatePlayableCard({
  template,
  isMounted,
  qualityMode,
  onActivate,
  onOpenInActive,
}: {
  template: TemplateSpec;
  isMounted: boolean;
  qualityMode: QualityMode;
  onActivate: () => void;
  onOpenInActive: () => void;
}) {
  const stageRef = useRef<MosaicStageHandle>(null);
  const timeRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [freeCamera, setFreeCamera] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);

  const isLongForm = template.format === 'long-form';

  const initialCam: CameraCoords =
    template.id === 'prism'
      ? {
          pos: DEFAULT_TEMPLATE_CAMERAS.prism.lowPos,
          target: DEFAULT_TEMPLATE_CAMERAS.prism.lowTarget,
          fov: DEFAULT_TEMPLATE_CAMERAS.prism.fov,
          rot: [37, 0, 0],
          zoomSlider: 0,
        }
      : {
          pos: DEFAULT_TEMPLATE_CAMERAS[template.id].pos,
          target: DEFAULT_TEMPLATE_CAMERAS[template.id].target,
          fov: DEFAULT_TEMPLATE_CAMERAS[template.id].fov,
          rot: template.id === 'atlas' ? [3, 0, 0] : [55, 0, 0],
          zoomSlider: 0,
        };
  const [camCoords, setCamCoords] = useState<CameraCoords>(initialCam);
  const effectiveFreeCamera = isMounted && freeCamera;

  const togglePlayback = () => {
    if (!isMounted) {
      timeRef.current = 0;
      setIsPlaying(true);
      onActivate();
      return;
    }
    setIsPlaying((prev) => {
      if (prev) return false;
      if (timeRef.current >= template.duration - 0.05) {
        timeRef.current = 0;
        stageRef.current?.setTime(0);
      }
      return true;
    });
  };

  const handleStageTap = () => {
    if (effectiveFreeCamera) return;
    togglePlayback();
  };

  const handleToggleFreeCamera = () => {
    const next = !effectiveFreeCamera;
    setFreeCamera(next);
    if (next) {
      setIsPlaying(false);
      if (!isMounted) {
        onActivate();
      }
    }
  };

  const rollPart = camCoords.rot[2] !== 0 ? `, roll: ${camCoords.rot[2]}deg` : '';
  const formattedCoords = `${template.name} camera -> pos: [${camCoords.pos.join(', ')}], target: [${camCoords.target.join(', ')}], fov: ${camCoords.fov}${rollPart}`;

  const handleCopyCoords = async () => {
    try {
      await navigator.clipboard.writeText(formattedCoords);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = formattedCoords;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedCoords(true);
    window.setTimeout(() => setCopiedCoords(false), 1800);
  };

  return (
    <article className="glass-card flex flex-col overflow-hidden rounded-[28px] p-4 sm:p-5">
      {/* Stage slot: invisible tap-to-play/pause/restart center target, NO auto-play, NO visible play badge */}
      <div
        className={`relative w-full overflow-hidden rounded-2xl border border-white/10 ${
          isLongForm ? 'aspect-[16/9]' : 'aspect-[9/16]'
        }`}
        style={{
          background: `linear-gradient(180deg, ${template.backdrop.topHex} 0%, ${template.backdrop.bottomHex} 100%)`,
        }}
      >
        {isMounted ? (
          isLongForm ? (
            <LongFormStage
              ref={stageRef}
              item={templateToPlayable(template)}
              timeRef={timeRef}
              isPlaying={isPlaying}
              qualityMode={qualityMode}
              loop={false}
              freeCamera={effectiveFreeCamera}
              onCameraChange={setCamCoords}
              onEnded={() => setIsPlaying(false)}
              onTogglePlay={handleStageTap}
              className="h-full w-full"
            />
          ) : (
            <MosaicStage
              ref={stageRef}
              item={templateToPlayable(template)}
              timeRef={timeRef}
              isPlaying={isPlaying}
              qualityMode={qualityMode}
              loop={false}
              freeCamera={effectiveFreeCamera}
              onCameraChange={setCamCoords}
              onEnded={() => setIsPlaying(false)}
              onTogglePlay={handleStageTap}
              className="h-full w-full"
            />
          )
        ) : (
          <div className="relative flex h-full w-full items-center justify-center p-5">
            {isLongForm ? (
              <div className="relative h-[84%] aspect-[9/16] overflow-hidden rounded-md border-b-[6px] border-[#0D1014] bg-[#0D1014] shadow-[0_24px_48px_rgba(0,0,0,0.75)]">
                <img
                  src={template.mockupImage}
                  alt={`${template.name} — ${template.mockupLabel}`}
                  className="h-full w-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(16,18,20,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,18,20,0.45) 1px, transparent 1px)',
                    backgroundSize: '3.7037% 2.0833%',
                  }}
                />
              </div>
            ) : (
              <div className="relative aspect-square w-4/5 max-w-[230px] overflow-hidden rounded-2xl border-[6px] border-[#181C20] bg-[#101214] shadow-[0_24px_45px_rgba(0,0,0,0.48)]">
                <img
                  src={template.mockupImage}
                  alt={`${template.name} — ${template.mockupLabel}`}
                  className="h-full w-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    backgroundImage:
                      'linear-gradient(to right, rgba(16,18,20,0.48) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,18,20,0.48) 1px, transparent 1px)',
                    backgroundSize: '6.666% 6.666%',
                  }}
                />
              </div>
            )}

            {/* Completely invisible play/pause/restart button centered over the video stage */}
            <button
              type="button"
              onClick={handleStageTap}
              aria-label={`Play ${template.name} preview`}
              className="absolute inset-0 z-10 cursor-pointer bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#38BDF8]"
            />
          </div>
        )}
      </div>

      {/* Card footer: title + chevron collapsible details + full-width Open in Active button */}
      <div className="mt-4 flex flex-1 flex-col justify-between gap-3">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-xl font-bold text-white">{template.name}</h3>
            <span className="font-mono text-xs tabular-nums text-[#FACC15]">
              {template.duration.toFixed(1)}s · {template.fps} fps · {isLongForm ? '16:9' : '9:16'}
            </span>
          </div>
          <p className="text-xs text-[#38BDF8]">{template.endingStyle}</p>

          <CollapsibleDetails
            open={detailsOpen}
            onToggle={() => setDetailsOpen((o) => !o)}
            label="Details"
          >
            <p className="text-xs leading-relaxed text-slate-300">
              {template.description}
            </p>
            <p className="mt-2 font-mono text-[11px] text-slate-400">
              Camera: {template.cameraBehavior}
            </p>
          </CollapsibleDetails>
        </div>

        <div className="mt-1 space-y-2.5">
          {/* Gray-bordered Camera Free Mode button with yellow radio indicator */}
          <div
            className={`overflow-hidden rounded-2xl border transition-colors ${
              effectiveFreeCamera
                ? 'border-white/15 bg-white/[0.04]'
                : 'border-white/12 bg-transparent hover:border-white/25'
            }`}
          >
            <button
              type="button"
              role="switch"
              aria-checked={effectiveFreeCamera}
              onClick={handleToggleFreeCamera}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm font-semibold text-slate-200 transition-colors cursor-pointer"
            >
              <span
                aria-hidden="true"
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                  effectiveFreeCamera ? 'border-[#FACC15]' : 'border-[#FACC15]/75'
                }`}
              >
                {effectiveFreeCamera && <span className="h-2 w-2 rounded-full bg-[#FACC15]" />}
              </span>
              <span className="truncate">Camera Free Mode</span>
            </button>

            {effectiveFreeCamera && (
              <div className="border-t border-white/10 px-4 py-3 space-y-3">
                {/* Playback + helper + copy coordinates */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={togglePlayback}
                      aria-label={isPlaying ? 'Pause video preview' : 'Play video preview'}
                      title={isPlaying ? 'Pause' : 'Play'}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#07090F]/60 text-slate-200 transition-colors hover:border-white/30 hover:text-white active:scale-95 cursor-pointer"
                    >
                      {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
                    </button>
                    <span className="truncate text-[11px] font-medium text-slate-400">
                      Drag or pinch · fine-tune below
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCoords}
                    aria-label={copiedCoords ? 'Copied coordinates' : 'Copy camera coordinates'}
                    title={copiedCoords ? 'Copied' : 'Copy coordinates'}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#07090F]/50 text-slate-300 transition-colors hover:border-white/30 hover:text-white active:scale-95 cursor-pointer"
                  >
                    {copiedCoords ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>

                {/* Pan (X, Y, Z) with minus on left and plus on right */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Pan
                  </div>
                  {(['x', 'y', 'z'] as const).map((axis, idx) => (
                    <div
                      key={`pan-${axis}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#07090F]/65 px-1.5 py-1"
                    >
                      <button
                        type="button"
                        onClick={() => stageRef.current?.panCamera(axis, -0.25)}
                        aria-label={`Decrease pan ${axis.toUpperCase()}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-slate-200 transition-colors hover:border-white/30 hover:bg-white/[0.09] active:scale-95 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] tabular-nums">
                        <span className="text-[10px] uppercase text-slate-500">{axis}</span>
                        <span className="text-white">{camCoords.pos[idx].toFixed(2)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => stageRef.current?.panCamera(axis, 0.25)}
                        aria-label={`Increase pan ${axis.toUpperCase()}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-slate-200 transition-colors hover:border-white/30 hover:bg-white/[0.09] active:scale-95 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Rotation (X, Y, Z) with minus on left and plus on right */}
                <div className="space-y-1.5">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Rotation
                  </div>
                  {(['x', 'y', 'z'] as const).map((axis, idx) => (
                    <div
                      key={`rot-${axis}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/8 bg-[#07090F]/65 px-1.5 py-1"
                    >
                      <button
                        type="button"
                        onClick={() => stageRef.current?.rotateCamera(axis, -3)}
                        aria-label={`Decrease rotation ${axis.toUpperCase()}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-slate-200 transition-colors hover:border-white/30 hover:bg-white/[0.09] active:scale-95 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] tabular-nums">
                        <span className="text-[10px] uppercase text-slate-500">{axis}</span>
                        <span className="text-white">{camCoords.rot[idx]}°</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => stageRef.current?.rotateCamera(axis, 3)}
                        aria-label={`Increase rotation ${axis.toUpperCase()}`}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-white/[0.04] text-slate-200 transition-colors hover:border-white/30 hover:bg-white/[0.09] active:scale-95 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Zoom slider with default value centered at 0 */}
                <div className="space-y-1.5 rounded-xl border border-white/8 bg-[#07090F]/65 px-3 py-2.5">
                  <div className="flex items-center justify-between text-[10px] font-medium">
                    <span className="uppercase tracking-wider text-slate-400">Zoom</span>
                    <span className="font-mono tabular-nums text-slate-300">
                      {camCoords.zoomSlider > 0 ? `+${camCoords.zoomSlider}` : camCoords.zoomSlider}
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-[1.5px] -translate-x-1/2 -translate-y-1/2 bg-white/30"
                    />
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      step={1}
                      value={camCoords.zoomSlider}
                      onChange={(e) => stageRef.current?.setZoomOffset(Number(e.target.value))}
                      aria-label="Camera zoom slider"
                      className="relative z-10 h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-[#FACC15]"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-white/8 bg-[#07090F]/65 px-3 py-2 font-mono text-[10px] leading-relaxed text-slate-300 break-words select-all">
                  <div>
                    <span className="text-slate-500">target:</span>{' '}
                    [{camCoords.target.map((n) => n.toFixed(2)).join(', ')}]
                  </div>
                  <div>
                    <span className="text-slate-500">fov:</span> {camCoords.fov.toFixed(1)}
                    {camCoords.rot[2] !== 0 && (
                      <>
                        {' · '}
                        <span className="text-slate-500">roll:</span> {camCoords.rot[2]}°
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenInActive}
            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white transition-transform hover:brightness-110 active:scale-[0.98] cursor-pointer"
          >
            <span>Open in Active</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function VaultView({
  activeVaultTab,
  onVaultTabChange,
  qualityMode,
  onOpenInActive,
  onNavigate,
}: VaultViewProps) {
  // No template auto-plays or mounts running initially; user taps center of any card to play
  const [activeMountedId, setActiveMountedId] = useState<string | null>(null);
  const [templateSubTab, setTemplateSubTab] = useState<TemplateFormat>('shorts');
  const [sharedTrapdoor, setSharedTrapdoor] = useState(0.35);
  const [openAssetDetails, setOpenAssetDetails] = useState<Record<string, boolean>>({
    mosaic: false,
    tray: false,
    studio: false,
    atlasStand: false,
    atlasEasel: false,
    atlasStudio: false,
  });

  const filteredTemplates = TEMPLATES.filter((t) => t.format === templateSubTab);
  const shortsCount = TEMPLATES.filter((t) => t.format === 'shorts').length;
  const longFormCount = TEMPLATES.filter((t) => t.format === 'long-form').length;
  const referenceTemplates = TEMPLATES.filter((t) => Boolean(t.referenceVideo));

  const toggleAssetDetail = (
    key: 'mosaic' | 'tray' | 'studio' | 'atlasStand' | 'atlasEasel' | 'atlasStudio'
  ) => {
    setOpenAssetDetails((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const vaultTabs: Array<{ id: VaultTab; label: string; icon: typeof Home }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'templates', label: 'Templates', icon: Layers },
    { id: 'assets', label: '3D Assets', icon: Box },
    { id: 'images', label: 'Images', icon: ImageIcon },
  ];

  const activeProjectImages = PROJECTS.map((p) => ({
    id: p.id,
    title: p.title,
    url: p.imageUrl,
    label: p.imageLabel,
  }));

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 px-4 pb-32 pt-4">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-white">Vault</h1>
      </div>

      {/* 4 Internal Tabs segmented pill bar matching Greduz C.I. screenshot */}
      <div className="inline-flex w-full items-center gap-1 overflow-x-auto rounded-full border border-white/12 bg-[#0B0F19]/90 p-1.5 no-scrollbar">
        {vaultTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeVaultTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onVaultTabChange(tab.id)}
              className={`flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white text-[#07090F] shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* HOME TAB */}
      {activeVaultTab === 'home' && (
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <article className="glass-card flex flex-col justify-between rounded-[28px] p-6">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Layers className="h-4 w-4 text-[#FACC15]" />
                  <span>Templates</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-white">{TEMPLATES.length} permanent</span>
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold text-white">Templates</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Playable 60 FPS Shorts and Long-Form 16:9 templates — Everest, Prism, Swiss, Neon, and Atlas — each with its own artwork mockup and camera choreography.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onVaultTabChange('templates')}
                className="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white py-3 text-sm font-semibold text-[#07090F] transition-colors hover:bg-[#FACC15] cursor-pointer"
              >
                <span>Open Templates</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </article>

            <article className="glass-card flex flex-col justify-between rounded-[28px] p-6">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Box className="h-4 w-4 text-[#38BDF8]" />
                  <span>3D Assets</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-white">6 rigs</span>
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold text-white">3D Assets</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Interactive orbit previews for Shorts rigs plus Atlas&apos;s tall dark metallic stand, 10×15 easel board, and infinite glossy floor over black void.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onVaultTabChange('assets')}
                className="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white py-3 text-sm font-semibold text-[#07090F] transition-colors hover:bg-[#38BDF8] cursor-pointer"
              >
                <span>Open 3D Assets</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </article>

            <article className="glass-card flex flex-col justify-between rounded-[28px] p-6">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <ImageIcon className="h-4 w-4 text-[#2563EB]" />
                  <span>Images</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-white">
                    {activeProjectImages.length} project · 4 refs
                  </span>
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold text-white">Images</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">
                  Active project artwork library plus inline HTML5 players for all four saved reference videos to compare against each template.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onVaultTabChange('images')}
                className="mt-6 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white py-3 text-sm font-semibold text-[#07090F] transition-colors hover:bg-[#FACC15] cursor-pointer"
              >
                <span>Open Images</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </article>
          </div>

          {/* Standalone Legal Pages & App Branding */}
          <article className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#38BDF8]" />
              <h2 className="font-display text-lg font-bold text-white">Legal &amp; App Branding</h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <a
                href="/vault/privacy-policy"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/vault/privacy-policy');
                }}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#07090F]/55 p-3.5 transition-colors hover:border-white/25 group"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#38BDF8]/12 text-[#38BDF8]">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white group-hover:text-[#FACC15] transition-colors">
                      Privacy Policy
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-400">
                      /vault/privacy-policy
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
              </a>

              <a
                href="/vault/terms-of-service"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/vault/terms-of-service');
                }}
                className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#07090F]/55 p-3.5 transition-colors hover:border-white/25 group"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FACC15]/12 text-[#FACC15]">
                    <FileText className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white group-hover:text-[#FACC15] transition-colors">
                      Terms of Service
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-400">
                      /vault/terms-of-service
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-hover:translate-x-0.5 group-hover:text-white" />
              </a>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#07090F]/55 p-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src="/cube-canvas-logo-hd.png"
                  alt="Cube Canvas App Logo"
                  className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-white/15"
                />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white">App Logo (120×120 PNG)</div>
                  <div className="truncate font-mono text-[11px] text-slate-400">
                    /cube-canvas-logo.png
                  </div>
                </div>
              </div>
              <a
                href="/cube-canvas-logo.png"
                download="cube-canvas-logo.png"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white transition-colors hover:border-[#FACC15]/60 hover:bg-[#FACC15] hover:text-[#07090F] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Logo</span>
              </a>
            </div>
          </article>
        </div>
      )}

      {/* TEMPLATES TAB */}
      {activeVaultTab === 'templates' && (
        <div className="space-y-4">
          {/* Shorts / Long-Form segmented sub-tabs */}
          <div className="inline-flex w-full sm:w-auto items-center gap-1 rounded-full border border-white/12 bg-[#0B0F19]/90 p-1">
            {(
              [
                { id: 'shorts', label: 'Shorts', count: shortsCount },
                { id: 'long-form', label: 'Long-Form', count: longFormCount },
              ] as const
            ).map((sub) => {
              const active = templateSubTab === sub.id;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    setTemplateSubTab(sub.id);
                    setActiveMountedId(null);
                  }}
                  className={`flex flex-1 sm:flex-initial items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#FACC15] text-[#07090F] shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <span>{sub.label}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active ? 'text-[#07090F]/75' : 'text-slate-500'
                    }`}
                  >
                    {sub.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            className={
              templateSubTab === 'long-form'
                ? 'grid gap-5 grid-cols-1'
                : 'grid gap-5 sm:grid-cols-2'
            }
          >
            {filteredTemplates.map((tpl) => (
              <TemplatePlayableCard
                key={tpl.id}
                template={tpl}
                isMounted={activeMountedId === tpl.id}
                qualityMode={qualityMode}
                onActivate={() => setActiveMountedId(tpl.id)}
                onOpenInActive={() => onOpenInActive(templateToPlayable(tpl))}
              />
            ))}
          </div>
        </div>
      )}

      {/* 3D ASSETS TAB — details collapsed by default behind animated chevron */}
      {activeVaultTab === 'assets' && (
        <div className="space-y-5">
          <article className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-white">
                5×5 Rubik&apos;s Cube Mosaic
              </h2>
              <span className="font-mono text-xs text-[#FACC15]">25 cubes · 225 top tiles</span>
            </div>
            <AssetInspector assetKind="mosaic" />
            <CollapsibleDetails
              open={openAssetDetails.mosaic}
              onToggle={() => toggleAssetDetail('mosaic')}
              label="Details"
            >
              <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                <div>
                  <div className="text-slate-500">Cubie Body</div>
                  <div className="mt-0.5 font-mono font-semibold text-white">#101214 matte</div>
                </div>
                <div>
                  <div className="text-slate-500">Stickers</div>
                  <div className="mt-0.5 font-semibold text-white">Beveled glossy</div>
                </div>
                <div>
                  <div className="text-slate-500">Grid Size</div>
                  <div className="mt-0.5 font-mono font-semibold text-white">5×5 × 3×3×3</div>
                </div>
                <div>
                  <div className="text-slate-500">Side Palette</div>
                  <div className="mt-0.5 font-semibold text-white">Classic 6-color</div>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Each of the 25 cubes contains 27 rounded matte dark-black plastic cubies with crisp seam gaps and slightly raised, pillowed glossy sticker tiles displaying one cohesive image sliced across all 225 top tiles.
              </p>
            </CollapsibleDetails>
          </article>

          <article className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-white">
                Matte Charcoal-Black Tray Box
              </h2>
              <span className="font-mono text-xs text-[#38BDF8]">#181C20 · Dual trapdoor</span>
            </div>
            <AssetInspector
              assetKind="tray"
              trapdoor={sharedTrapdoor}
              onTrapdoorChange={setSharedTrapdoor}
            />
            <CollapsibleDetails
              open={openAssetDetails.tray}
              onToggle={() => toggleAssetDetail('tray')}
              label="Details"
            >
              <p className="text-xs leading-relaxed text-slate-400">
                Identical thin-walled matte charcoal box shared across every project. Features slightly beveled top rims for overhead specular highlights, hairline interior clearance around the 25 cubes, and two hinged split bottom flaps that swing downward for Prism&apos;s drop ending.
              </p>
            </CollapsibleDetails>
          </article>

          <article className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-white">
                Studio Floor &amp; Backdrop Environment
              </h2>
              <span className="font-mono text-xs text-[#38BDF8]">Matte &amp; Glossy</span>
            </div>
            <AssetInspector
              assetKind="studio"
              trapdoor={sharedTrapdoor}
              onTrapdoorChange={setSharedTrapdoor}
            />
            <CollapsibleDetails
              open={openAssetDetails.studio}
              onToggle={() => toggleAssetDetail('studio')}
              label="Details"
            >
              <p className="text-xs leading-relaxed text-slate-400">
                Seamless gradient studio sweep illuminated by a calibrated overhead key, cool rim fill, and RoomEnvironment reflections. Toggle presets above to compare the matte sweeps (Everest, Swiss, Neon) against Prism&apos;s silver-grey glossy reflective floor.
              </p>
            </CollapsibleDetails>
          </article>

          <article className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-white">
                Atlas Tall Laptop Riser Stand
              </h2>
              <span className="font-mono text-xs text-[#FACC15]">Dark metallic · Pure PBR</span>
            </div>
            <AssetInspector assetKind="atlas-stand" />
            <CollapsibleDetails
              open={openAssetDetails.atlasStand}
              onToggle={() => toggleAssetDetail('atlasStand')}
              label="Details"
            >
              <p className="text-xs leading-relaxed text-slate-400">
                Articulated tall dual-arm dark metallic riser stand automatically tinted darker than the active studio backdrop so it pops crisply off the floor. Includes an open-frame beveled base plate, rubber corner feet, twin lift struts with dark tinted hinge knuckles, solid beveled upper cradle deck with silicone anti-slip pads, rear mounting brackets, and curved rubber-tipped retention hooks.
              </p>
            </CollapsibleDetails>
          </article>

          <article className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-white">
                Atlas 10×15 Easel Board
              </h2>
              <span className="font-mono text-xs text-[#38BDF8]">#0D1014 · Elevated mount</span>
            </div>
            <AssetInspector assetKind="atlas-easel" />
            <CollapsibleDetails
              open={openAssetDetails.atlasEasel}
              onToggle={() => toggleAssetDetail('atlasEasel')}
              label="Details"
            >
              <p className="text-xs leading-relaxed text-slate-400">
                Modular matte charcoal-black flat backing plate with a solid bottom resting shelf, low front retention lip, and dual aluminum rear mounting rails supporting 150 Rubik&apos;s cubes (10 wide × 15 tall, 2:3 cover-cropped). Contains zero side or top walls so every cube reads cleanly from every angle. Toggle between mounted on the riser stand or solo inspection.
              </p>
            </CollapsibleDetails>
          </article>

          <article className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-white">
                Atlas Infinite Floor Studio
              </h2>
              <span className="font-mono text-xs text-[#FACC15]">Infinite floor · Black void</span>
            </div>
            <AssetInspector assetKind="atlas-studio" />
            <CollapsibleDetails
              open={openAssetDetails.atlasStudio}
              onToggle={() => toggleAssetDetail('atlasStudio')}
              label="Details"
            >
              <p className="text-xs leading-relaxed text-slate-400">
                Open-horizon dark red satin-gloss studio floor extending smoothly to infinity against a pure black void with zero visible walls or edges. Preserves layered grounded contact shadows and full pure invisible PBR studio lighting with zero directional or point lights.
              </p>
            </CollapsibleDetails>
          </article>
        </div>
      )}

      {/* IMAGES TAB */}
      {activeVaultTab === 'images' && (
        <div className="space-y-8">
          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-white">Project Images</h2>
              <span className="font-mono text-xs text-slate-400">
                {activeProjectImages.length} active
              </span>
            </div>

            {activeProjectImages.length === 0 ? (
              <div className="glass-card rounded-[24px] p-6 text-center">
                <p className="text-sm text-slate-300">
                  No active project images yet.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Images attached to future projects under <code className="font-mono text-[#FACC15]">src/projects/</code> appear here automatically.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {activeProjectImages.map((img) => (
                  <div key={img.id} className="glass-card overflow-hidden rounded-2xl p-2">
                    <img
                      src={img.url}
                      alt={img.label}
                      className="aspect-square w-full rounded-xl object-cover"
                    />
                    <div className="mt-2 px-1">
                      <div className="truncate text-xs font-semibold text-white">{img.title}</div>
                      <div className="truncate text-[11px] text-slate-400">{img.label}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <div className="flex items-center gap-2">
                <Video className="h-4 w-4 text-[#FACC15]" />
                <h2 className="font-display text-xl font-bold text-white">Reference Videos</h2>
              </div>
              <span className="font-mono text-xs text-slate-400">{referenceTemplates.length} local MP4s</span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {referenceTemplates.map((tpl) => (
                <article key={tpl.id} className="glass-card overflow-hidden rounded-[24px] p-4 space-y-3">
                  <div className="overflow-hidden rounded-2xl border border-white/10 bg-black aspect-[9/16] max-h-[420px] mx-auto w-full">
                    <video
                      src={tpl.referenceVideo}
                      controls
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-contain bg-black"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div>
                      <h3 className="font-display text-base font-bold text-white">{tpl.name}</h3>
                      <p className="font-mono text-xs text-[#38BDF8]">{tpl.referenceFileName}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenInActive(templateToPlayable(tpl))}
                      className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:border-[#FACC15]/60 hover:bg-[#FACC15] hover:text-[#07090F] whitespace-nowrap cursor-pointer"
                    >
                      Compare Live
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
