import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Volume2,
  VolumeX,
  ArrowRight,
  Layers,
  Film,
  Camera,
  Repeat,
} from 'lucide-react';
import type { PlayableItem, QualityMode } from '../types/studio';
import { MosaicStage, type MosaicStageHandle } from '../engine/MosaicStage';
import { LongFormStage } from '../engine/LongFormStage';
import { SFX_ASSETS, studioAudio } from '../engine/sfxLibrary';
import type { CompiledChoreography } from '../engine/choreographies';
import type { CompiledAtlasChoreography } from '../engine/longFormChoreography';
import { ExportPanel } from './ExportPanel';
import { ThumbnailSection } from './ThumbnailSection';

interface ActiveViewProps {
  item: PlayableItem | null;
  qualityMode: QualityMode;
  onQualityModeChange: (mode: QualityMode) => void;
  onOpenVaultTemplates: () => void;
}

function formatClock(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

export function ActiveView({
  item,
  qualityMode,
  onQualityModeChange,
  onOpenVaultTemplates,
}: ActiveViewProps) {
  const stageRef = useRef<MosaicStageHandle>(null);
  const fullscreenShellRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef(0);
  const autoPlayOnReadyRef = useRef(false);
  const [stageLoaded, setStageLoaded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [displayTime, setDisplayTime] = useState(0);
  const [muted, setMuted] = useState(false);
  const [horizontalView, setHorizontalView] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [choreo, setChoreo] = useState<CompiledChoreography | CompiledAtlasChoreography | null>(null);
  const [playingSfxId, setPlayingSfxId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Reset timeline when switching active item — stay unloaded/still until user taps Play so landing never hangs
  useEffect(() => {
    timeRef.current = 0;
    autoPlayOnReadyRef.current = false;
    setStageLoaded(false);
    setDisplayTime(0);
    setIsPlaying(false);
    setChoreo(null);
    studioAudio.stopBgm();
    studioAudio.resetTimeline(-1);
    return () => {
      studioAudio.stopBgm();
    };
  }, [item?.id]);

  // Keep UI scrubber, SFX scheduler & BGM synced smoothly only once 3D stage is loaded & playing
  useEffect(() => {
    if (!item || !stageLoaded) return;
    if (!isPlaying) {
      studioAudio.stopBgm();
      return;
    }
    let rafId = 0;
    const sync = () => {
      const t = timeRef.current;
      setDisplayTime(t);
      if (choreo) {
        studioAudio.tick(t, choreo.sfxCues, true);
        studioAudio.syncBgm(t, choreo.duration, true, item.bgm);
      }
      rafId = requestAnimationFrame(sync);
    };
    rafId = requestAnimationFrame(sync);
    return () => cancelAnimationFrame(rafId);
  }, [item, stageLoaded, choreo, isPlaying]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  if (!item) {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center justify-center px-4 pb-28 pt-12 text-center">
        <div className="glass-card w-full rounded-[32px] p-8 sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#38BDF8]/25 bg-gradient-to-br from-[#2563EB]/25 to-[#FACC15]/15 text-[#FACC15]">
            <Film className="h-7 w-7" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
            No active project loaded
          </h1>
          <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-slate-400">
            Cube Canvas starts with zero demo projects. Open the Vault to preview any of the four permanent 3D Rubik&apos;s Cube Mosaic templates at 60 FPS inside Active.
          </p>
          <button
            type="button"
            onClick={onOpenVaultTemplates}
            className="mt-7 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-7 py-3.5 text-sm font-semibold text-white shadow-[0_10px_28px_rgba(37,99,235,0.35)] transition-transform hover:brightness-110 active:scale-[0.98] cursor-pointer"
          >
            <Layers className="h-4 w-4 text-[#FACC15]" />
            <span>Open Vault Templates</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const handleStageReady = (c: CompiledChoreography | CompiledAtlasChoreography) => {
    setChoreo(c);
    if (autoPlayOnReadyRef.current) {
      autoPlayOnReadyRef.current = false;
      studioAudio.resetTimeline(timeRef.current - 0.02);
      setIsPlaying(true);
    }
  };

  const handleTogglePlay = async () => {
    const audioReady = studioAudio.unlockAndPreload(item.usedSfxFiles, item.bgm);
    if (!stageLoaded) {
      autoPlayOnReadyRef.current = true;
      setStageLoaded(true);
      await audioReady;
      return;
    }
    await audioReady;
    setIsPlaying((prev) => {
      const next = !prev;
      if (next) {
        // Restart from 0 if already at the end
        if (timeRef.current >= item.duration - 0.05) {
          timeRef.current = 0;
          setDisplayTime(0);
          stageRef.current?.setTime(0);
          studioAudio.resetTimeline(-0.02);
        } else {
          studioAudio.resetTimeline(timeRef.current - 0.02);
        }
      } else {
        studioAudio.stopBgm();
      }
      return next;
    });
  };

  const handleRestart = async () => {
    await studioAudio.unlockAndPreload(item.usedSfxFiles, item.bgm);
    timeRef.current = 0;
    setDisplayTime(0);
    studioAudio.stopBgm();
    studioAudio.resetTimeline(-0.02);
    if (!stageLoaded) {
      autoPlayOnReadyRef.current = true;
      setStageLoaded(true);
      return;
    }
    stageRef.current?.setTime(0);
    setIsPlaying(true);
  };

  const handleScrub = (val: number) => {
    timeRef.current = val;
    setDisplayTime(val);
    if (!stageLoaded) {
      autoPlayOnReadyRef.current = false;
      setStageLoaded(true);
      return;
    }
    stageRef.current?.setTime(val);
    studioAudio.resetTimeline(val);
  };

  const handleToggleMute = async () => {
    await studioAudio.unlockAndPreload(item.usedSfxFiles, item.bgm);
    const next = !muted;
    setMuted(next);
    studioAudio.setMuted(next);
    if (next) studioAudio.stopBgm();
  };

  const handleFullscreen = async () => {
    const target = fullscreenShellRef.current;
    if (!target) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await target.requestFullscreen();
      }
    } catch {
      // Ignore if fullscreen is blocked by iframe policy
    }
  };

  const handleAuditionSfx = async (id: PlayableItem['usedSfxFiles'][number]) => {
    setPlayingSfxId(id);
    await studioAudio.playSingle(id, 0.9, 1);
    window.setTimeout(() => setPlayingSfxId(null), 320);
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1800);
  };

  const activePhase = item.phases.find(
    (p) => displayTime >= p.start && displayTime < p.end
  ) || item.phases[item.phases.length - 1];

  const isLongForm = item.format === 'long-form';

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5 px-4 pb-32 pt-4">
      {/* Zero-clutter Video Preview Stage */}
      <div
        ref={fullscreenShellRef}
        className={`relative mx-auto overflow-hidden rounded-[28px] border border-white/12 bg-black shadow-[0_24px_60px_rgba(0,0,0,0.65)] transition-all duration-300 ${
          isFullscreen
            ? 'flex h-screen w-screen items-center justify-center rounded-none border-none'
            : isLongForm || horizontalView
              ? 'aspect-[16/9] w-full max-w-[680px]'
              : 'aspect-[9/16] w-full max-w-[360px]'
        }`}
      >
        {!stageLoaded ? (
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={`Load and play ${item.title}`}
            className="group relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-6 text-center cursor-pointer"
            style={{
              background: isLongForm
                ? `radial-gradient(ellipse 85% 65% at 50% 62%, ${item.backdrop.bottomHex} 0%, #050608 75%)`
                : `linear-gradient(180deg, ${item.backdrop.topHex} 0%, ${item.backdrop.bottomHex} 100%)`,
            }}
          >
            <div className="absolute inset-0 bg-black/28" />
            <div
              className={`relative overflow-hidden rounded-2xl border border-white/15 bg-[#12161B] p-2 shadow-[0_24px_55px_rgba(0,0,0,0.65)] transition-transform duration-300 group-hover:scale-[1.02] ${
                isLongForm ? 'aspect-[2/3] h-[72%]' : 'aspect-square w-[74%] max-w-[240px]'
              }`}
            >
              <img
                src={item.imageUrl}
                alt={item.title}
                className="h-full w-full rounded-xl object-cover"
                draggable={false}
              />
            </div>

            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-[#FACC15] to-[#EAB308] text-[#07090F] shadow-[0_12px_32px_rgba(0,0,0,0.55)] transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
                <Play className="h-7 w-7 fill-current ml-0.5" />
              </div>
              <span className="rounded-full border border-white/15 bg-[#07090F]/75 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-md">
                Tap to load &amp; play
              </span>
            </div>
          </button>
        ) : isLongForm ? (
          <LongFormStage
            ref={stageRef}
            item={item}
            timeRef={timeRef}
            isPlaying={isPlaying}
            qualityMode={qualityMode}
            loop={false}
            onEnded={() => setIsPlaying(false)}
            onReady={handleStageReady}
            onTogglePlay={handleTogglePlay}
            className={
              isFullscreen
                ? 'w-[min(100vw,calc(100vh*16/9))] h-[min(100vh,calc(100vw*9/16))] shrink-0'
                : 'h-full w-full'
            }
          />
        ) : (
          <MosaicStage
            ref={stageRef}
            item={item}
            timeRef={timeRef}
            isPlaying={isPlaying}
            qualityMode={qualityMode}
            loop={false}
            onEnded={() => setIsPlaying(false)}
            onReady={handleStageReady}
            onTogglePlay={handleTogglePlay}
            className={
              isFullscreen
                ? 'w-[min(100vw,calc(100vh*9/16))] h-[min(100vh,calc(100vw*16/9))] shrink-0'
                : 'h-full w-full'
            }
          />
        )}
      </div>

      {/* Playback Controls Card matching Greduz Studio screenshots */}
      <section className="glass-card rounded-[28px] p-4 sm:p-5 space-y-4 overflow-hidden">
        {/* Top row: timestamp + status + audio + restart (guaranteed contained inside card) */}
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2 font-mono text-xs sm:text-sm tabular-nums min-w-0 overflow-hidden">
            <span className="font-semibold text-white shrink-0">{formatClock(displayTime)}</span>
            <span className="text-slate-500 shrink-0">/</span>
            <span className="text-slate-400 shrink-0">{formatClock(item.duration)}</span>
            <span className="text-slate-600 shrink-0 hidden min-[380px]:inline">·</span>
            <span
              className={`font-sans text-[11px] sm:text-xs font-medium truncate hidden min-[380px]:inline ${
                isPlaying ? 'text-[#FACC15]' : 'text-slate-400'
              }`}
            >
              {isPlaying ? 'Playing' : 'Paused'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Unmute sound effects' : 'Mute sound effects'}
              className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/5 text-slate-200 transition-colors hover:border-[#38BDF8]/60 hover:text-white cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-[#38BDF8]" />}
            </button>
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart playback"
              className="flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/5 text-slate-200 transition-colors hover:border-[#FACC15]/60 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Play/pause + scrubber */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? 'Pause' : 'Play'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FACC15] to-[#EAB308] text-[#07090F] shadow-[0_6px_18px_rgba(250,204,21,0.28)] transition-transform hover:brightness-105 active:scale-95 cursor-pointer"
          >
            {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="h-5 w-5 fill-current ml-0.5" />}
          </button>
          <input
            type="range"
            min={0}
            max={item.duration}
            step={0.01}
            value={Math.min(displayTime, item.duration)}
            onChange={(e) => handleScrub(parseFloat(e.target.value))}
            className="studio-slider flex-1"
            aria-label="Timeline scrubber"
          />
        </div>

        {/* Quality mode toggle: Ultra-Smooth vs Live 3D */}
        <div className="inline-flex w-full items-center gap-1 rounded-full border border-white/10 bg-[#07090F]/75 p-1">
          <button
            type="button"
            onClick={() => onQualityModeChange('ultra-smooth')}
            className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              qualityMode === 'ultra-smooth'
                ? 'bg-[#2563EB] text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Ultra-Smooth
          </button>
          <button
            type="button"
            onClick={() => onQualityModeChange('live-3d')}
            className={`flex-1 rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              qualityMode === 'live-3d'
                ? 'bg-white text-[#07090F] shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Live 3D
          </button>
        </div>

        {/* Portrait / Horizontal view toggle + circular fullscreen button */}
        <div className="flex items-center gap-2.5">
          {!isLongForm ? (
            <button
              type="button"
              onClick={() => setHorizontalView((v) => !v)}
              className="flex flex-1 items-center justify-center gap-2 rounded-full border border-white/14 bg-white/[0.04] px-5 py-3 text-sm font-medium text-white transition-colors hover:border-[#38BDF8]/50 hover:bg-white/[0.08] cursor-pointer"
            >
              <Smartphone className={`h-4 w-4 text-[#38BDF8] transition-transform ${horizontalView ? 'rotate-90' : ''}`} />
              <span>{horizontalView ? 'Portrait View' : 'Horizontal View'}</span>
            </button>
          ) : (
            <div className="flex flex-1 items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-5 py-3 text-xs font-medium text-slate-300">
              <Film className="h-4 w-4 text-[#FACC15]" />
              <span>Long-Form Widescreen · 16:9</span>
            </div>
          )}
          <button
            type="button"
            onClick={handleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white text-[#07090F] shadow-md transition-transform hover:scale-105 active:scale-95 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
          </button>
        </div>
      </section>

      {/* Active Template Overview (replaces Palette Overview) */}
      <section className="glass-card rounded-[28px] p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-white">
              Active Template
            </h2>
            <p className="mt-0.5 text-sm text-slate-400">
              {item.title} · {item.kind === 'template' ? 'Permanent Template' : 'Project'}
            </p>
          </div>
          <div className="text-right text-xs text-slate-400">
            <div className="font-mono font-semibold text-[#FACC15]">{item.duration.toFixed(1)}s</div>
            <div>{item.fps} fps · {isLongForm ? '16:9' : '9:16'}</div>
          </div>
        </div>

        {/* Visual Phase Proportion Bar */}
        <div className="space-y-2.5">
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#07090F]/80 p-0.5">
            {item.phases.map((phase) => {
              const pct = ((phase.end - phase.start) / item.duration) * 100;
              const isCurrent = activePhase?.id === phase.id;
              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => handleScrub(phase.start + 0.05)}
                  title={`${phase.label} (${phase.start.toFixed(1)}s–${phase.end.toFixed(1)}s)`}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-opacity cursor-pointer"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: phase.color,
                    opacity: isCurrent ? 1 : 0.48,
                  }}
                />
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {item.phases.map((phase) => {
              const isCurrent = activePhase?.id === phase.id;
              return (
                <button
                  key={phase.id}
                  type="button"
                  onClick={() => handleScrub(phase.start + 0.05)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isCurrent
                      ? 'bg-[#FACC15] text-[#07090F] font-semibold'
                      : 'border border-white/10 bg-white/[0.03] text-slate-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {phase.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Specs breakdown rows */}
        <div className="grid gap-3 border-t border-white/8 pt-4 sm:grid-cols-2">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#2563EB]/20 text-[#38BDF8]">
              <Repeat className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs text-slate-400">Loop Ending Type</div>
              <div className="text-sm font-semibold text-white">{item.endingStyle}</div>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#FACC15]/15 text-[#FACC15]">
              <Camera className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs text-slate-400">Camera Behavior</div>
              <div className="text-sm font-semibold text-white">{item.cameraBehavior}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Social Copy sections (Projects only — never shown on permanent templates) */}
      {item.kind === 'project' && item.socialCopy && (
        <>
          <section className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold tracking-tight text-white">
                TikTok Captions
              </h2>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {item.socialCopy.tiktokCaptions.map((caption, idx) => {
                const key = `tiktok-${item.id}-${idx}`;
                const isCopied = copiedKey === key;
                return (
                  <div
                    key={key}
                    className="relative flex w-72 shrink-0 flex-col rounded-2xl border border-white/10 bg-[#07090F]/65 p-4 pr-12"
                  >
                    <button
                      type="button"
                      onClick={() => handleCopyText(key, caption)}
                      aria-label={isCopied ? `Copied TikTok caption ${idx + 1}` : `Copy TikTok caption ${idx + 1}`}
                      className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-slate-300 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
                    >
                      {isCopied ? <Check className="h-3.5 w-3.5 text-[#FACC15]" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                      Option {idx + 1}
                    </span>
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-200">
                      {caption}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold tracking-tight text-white">
                YouTube Titles
              </h2>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {item.socialCopy.youtubeTitles.map((title, idx) => {
                const key = `yt-title-${item.id}-${idx}`;
                const isCopied = copiedKey === key;
                return (
                  <div
                    key={key}
                    className="relative flex w-72 shrink-0 flex-col rounded-2xl border border-white/10 bg-[#07090F]/65 p-4 pr-12"
                  >
                    <button
                      type="button"
                      onClick={() => handleCopyText(key, title)}
                      aria-label={isCopied ? `Copied YouTube title ${idx + 1}` : `Copy YouTube title ${idx + 1}`}
                      className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-slate-300 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
                    >
                      {isCopied ? <Check className="h-3.5 w-3.5 text-[#FACC15]" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                      Title {idx + 1}
                    </span>
                    <p className="mt-2 font-display text-sm font-semibold leading-snug text-white">
                      {title}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-bold tracking-tight text-white">
                YouTube Descriptions
              </h2>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {item.socialCopy.youtubeDescriptions.map((desc, idx) => {
                const key = `yt-desc-${item.id}-${idx}`;
                const isCopied = copiedKey === key;
                return (
                  <div
                    key={key}
                    className="relative flex w-80 shrink-0 flex-col rounded-2xl border border-white/10 bg-[#07090F]/65 p-4 pr-12"
                  >
                    <button
                      type="button"
                      onClick={() => handleCopyText(key, desc)}
                      aria-label={isCopied ? `Copied YouTube description ${idx + 1}` : `Copy YouTube description ${idx + 1}`}
                      className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-slate-300 transition-colors hover:border-white/30 hover:text-white cursor-pointer"
                    >
                      {isCopied ? <Check className="h-3.5 w-3.5 text-[#FACC15]" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                      For Title {idx + 1}
                    </span>
                    <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-200">
                      {desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
          {isLongForm && (
            <ThumbnailSection item={item} concepts={item.socialCopy.thumbnails} />
          )}
        </>
      )}

      {/* Long-form thumbnail showcase on Atlas template preview so the 3-variant 1280×720 downloader works immediately */}
      {item.kind === 'template' && isLongForm && (
        <ThumbnailSection item={item} />
      )}

      {/* Sound Effects Overview (replaces Animation Overview) */}
      <section className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold tracking-tight text-white">
            Sound Effects
          </h2>
          <span className="text-xs text-slate-400">
            {item.usedSfxFiles.length} real files · {choreo?.sfxCues.length ?? 0} synced hits
          </span>
        </div>

        <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
          {item.usedSfxFiles.map((id) => {
            const info = SFX_ASSETS[id];
            const isActiveHit = playingSfxId === id;
            const hitCount = choreo?.sfxCues.filter((c) => c.file === id).length ?? 0;
            return (
              <div
                key={id}
                className="flex w-60 shrink-0 flex-col justify-between rounded-2xl border border-white/10 bg-[#07090F]/65 p-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#38BDF8]">
                      {info.file.replace('/sfx/', '')}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-400">
                      {hitCount}×
                    </span>
                  </div>
                  <div className="mt-2 font-display text-sm font-semibold text-white">
                    {info.title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {info.role}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleAuditionSfx(id)}
                  className={`mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    isActiveHit
                      ? 'bg-[#FACC15] text-[#07090F]'
                      : 'border border-white/12 bg-white/5 text-white hover:border-[#38BDF8]/60 hover:bg-[#2563EB]/20'
                  }`}
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>{isActiveHit ? 'Playing' : `Preview (${info.durationSec.toFixed(2)}s)`}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Export MP4 Section */}
      <ExportPanel item={item} sfxHitCount={choreo?.sfxCues.length ?? 0} />
    </div>
  );
}
