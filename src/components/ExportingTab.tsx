import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  ExternalLink,
  Loader2,
  Minus,
  Plus,
  Rocket,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { PROJECTS } from '../projects';
import { getTemplateById } from '../templates';
import type { ProjectSpec } from '../types/studio';

const BATCH_STORAGE_KEY = 'cube-canvas-export-batch-v1';
const DISMISSED_BATCH_KEY = 'cube-canvas-dismissed-batch-v1';

type RenderFps = '60' | '30';
type RenderResolution = '1080p' | '720p' | '360p';
type PublishMode = 'publish' | 'export-only';
type ScheduleGapHours = 1 | 2 | 3;
type FirstPostMode = 'after-1m' | 'custom';
type CopyPresetIndex = 0 | 1 | 2;

type RunStage =
  | 'queued'
  | 'preparing'
  | 'rendering'
  | 'uploading-artifact'
  | 'publishing'
  | 'finished'
  | 'failed';

interface BatchJobMeta {
  projectId: string;
  orderIndex: number;
  title: string;
  imageUrl: string;
  templateName: string;
  isImmediateFirst: boolean;
  plannedPublishAt: string; // '' for immediate (~1 min after export finishes)
  dispatchOk: boolean;
  dispatchError?: string;
}

interface SavedBatch {
  batchId: string;
  createdAt: string;
  fps: RenderFps;
  resolution: RenderResolution;
  motionBlur: boolean;
  publishMode: PublishMode;
  gapHours: ScheduleGapHours;
  copyIndex: CopyPresetIndex;
  jobs: BatchJobMeta[];
}

interface JobLiveStatus {
  projectId: string;
  found: boolean;
  runId?: number;
  runUrl?: string | null;
  stage: RunStage;
  progress: number;
  label: string;
  frameText?: string | null;
  artifactId?: number | null;
  artifactName?: string | null;
  youtubeVideoId?: string | null;
  youtubePublishAt?: string | null;
}

interface GitHubConfigStatus {
  checked: boolean;
  configured: boolean;
  missing: string[];
  owner?: string;
  repo?: string;
}

function loadValidSavedBatch(): SavedBatch | null {
  try {
    const raw = window.localStorage.getItem(BATCH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedBatch;
    if (!parsed || !parsed.batchId || !Array.isArray(parsed.jobs) || parsed.jobs.length === 0) {
      window.localStorage.removeItem(BATCH_STORAGE_KEY);
      return null;
    }
    const currentIds = new Set(PROJECTS.map((p) => p.id));
    const allStillPresent = parsed.jobs.every((j) => currentIds.has(j.projectId));
    if (!allStillPresent) {
      // Auto-reset cleanly whenever a new batch of projects replaces the old ones
      window.localStorage.removeItem(BATCH_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function formatScheduledTime(iso: string | null | undefined, isImmediateFirst: boolean): string {
  if (!iso) {
    return isImmediateFirst ? '~1 min after export finishes' : 'Pending schedule';
  }
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso;
  return `${new Intl.DateTimeFormat(undefined, {
    timeZone: 'Africa/Lagos',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ts))} WAT`;
}

function shuffleIds(ids: string[]): string[] {
  const arr = [...ids];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getCopyForProject(project: ProjectSpec, copyIndex: CopyPresetIndex) {
  const title =
    project.socialCopy?.youtubeTitles?.[copyIndex] ||
    project.socialCopy?.youtubeTitles?.[0] ||
    `Making ${project.title} on Rubik's Cubes #shorts`;
  const description =
    project.socialCopy?.youtubeDescriptions?.[copyIndex] ||
    project.socialCopy?.youtubeDescriptions?.[0] ||
    `Building ${project.title} out of Rubik's cubes in Cube Canvas. #cubecanvas #rubikscube #mosaic #satisfying #shorts`;
  return { title, description };
}

// Africa/Lagos (Nigeria, WAT) is permanently UTC+1 with no DST.
const LAGOS_OFFSET_MS = 60 * 60 * 1000;

function getLagosNowParts() {
  const shifted = new Date(Date.now() + LAGOS_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
  };
}

function getNextDays(count: number): Array<{ key: string; label: string; sub: string; year: number; month: number; day: number }> {
  const days = [];
  const { year, month, day } = getLagosNowParts();
  for (let i = 0; i < count; i++) {
    const d = new Date(Date.UTC(year, month, day + i, 12, 0, 0));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const dt = d.getUTCDate();
    const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(dt).padStart(2, '0')}`;
    const label =
      i === 0
        ? 'Today'
        : i === 1
          ? 'Tomorrow'
          : new Intl.DateTimeFormat(undefined, { timeZone: 'Africa/Lagos', weekday: 'short' }).format(d);
    const sub = new Intl.DateTimeFormat(undefined, { timeZone: 'Africa/Lagos', month: 'short', day: 'numeric' }).format(d);
    days.push({
      key,
      label,
      sub,
      year: y,
      month: m,
      day: dt,
    });
  }
  return days;
}

function buildDefaultCustomDateTime() {
  // Default to the closest upcoming 6:00 AM Nigerian time (WAT, UTC+1):
  // Today 6:00 AM WAT if current Lagos time is before 6:00 AM; otherwise tomorrow 6:00 AM WAT.
  const { year, month, day, hour } = getLagosNowParts();
  const addDays = hour < 6 ? 0 : 1;
  const target = new Date(Date.UTC(year, month, day + addDays, 12, 0, 0));
  const dateKey = `${target.getUTCFullYear()}-${String(target.getUTCMonth() + 1).padStart(2, '0')}-${String(target.getUTCDate()).padStart(2, '0')}`;
  return { dateKey, hour12: 6, minute: 0, ampm: 'AM' as const };
}

function combineDateTimeMs(dateKey: string, hour12: number, minute: number, ampm: 'AM' | 'PM'): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return NaN;
  let hour24 = hour12 % 12;
  if (ampm === 'PM') hour24 += 12;
  // Convert wall-clock Nigerian time (UTC+1 / WAT) to exact UTC epoch milliseconds
  return Date.UTC(y, m - 1, d, hour24 - 1, minute, 0, 0);
}

function formatCompactSchedule(ms: number): string {
  return `${new Intl.DateTimeFormat(undefined, {
    timeZone: 'Africa/Lagos',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms))} WAT`;
}

export function ExportingTab() {
  // Active batch persisted minimally so progress survives reloads, auto-clears when PROJECTS change
  const [activeBatch, setActiveBatch] = useState<SavedBatch | null>(() =>
    typeof window !== 'undefined' ? loadValidSavedBatch() : null
  );
  const [isDiscoveringBatch, setIsDiscoveringBatch] = useState<boolean>(
    () => typeof window !== 'undefined' && !loadValidSavedBatch()
  );
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [statusByProject, setStatusByProject] = useState<Record<string, JobLiveStatus>>({});
  const [pollError, setPollError] = useState<string | null>(null);

  // Setup state (preserved in background while hidden during View 2)
  const [selectedIds, setSelectedIds] = useState<string[]>(() => PROJECTS.map((p) => p.id));
  const [fps, setFps] = useState<RenderFps>('60');
  const [resolution, setResolution] = useState<RenderResolution>('1080p');
  const [motionBlur, setMotionBlur] = useState(false);
  const [publishMode, setPublishMode] = useState<PublishMode>('publish');
  const [gapHours, setGapHours] = useState<ScheduleGapHours>(2);
  const [firstPostMode, setFirstPostMode] = useState<FirstPostMode>('custom');
  const [firstPostDropdownOpen, setFirstPostDropdownOpen] = useState(false);
  const [customDateKey, setCustomDateKey] = useState(() => buildDefaultCustomDateTime().dateKey);
  const [customHour12, setCustomHour12] = useState(() => buildDefaultCustomDateTime().hour12);
  const [customMinute, setCustomMinute] = useState(() => buildDefaultCustomDateTime().minute);
  const [customAmPm, setCustomAmPm] = useState<'AM' | 'PM'>(() => buildDefaultCustomDateTime().ampm);
  const [copyIndex, setCopyIndex] = useState<CopyPresetIndex>(0);

  const dateOptions = useMemo(() => getNextDays(14), []);
  const customPublishMs = useMemo(
    () => combineDateTimeMs(customDateKey, customHour12, customMinute, customAmPm),
    [customDateKey, customHour12, customMinute, customAmPm]
  );
  const isCustomTimeTooSoon =
    publishMode === 'publish' &&
    firstPostMode === 'custom' &&
    (!Number.isFinite(customPublishMs) || customPublishMs < Date.now() + 2 * 60 * 1000);

  const [isDispatching, setIsDispatching] = useState(false);
  const [dispatchError, setDispatchError] = useState<string | null>(null);

  const [ghConfig, setGhConfig] = useState<GitHubConfigStatus>({
    checked: false,
    configured: true,
    missing: [],
  });

  const pollTimerRef = useRef<number | null>(null);
  const justResetRef = useRef(false);

  // Check whether Vercel GitHub environment variables are configured
  useEffect(() => {
    let cancelled = false;
    fetch('/api/github/config')
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json();
      })
      .then((data) => {
        if (cancelled || !data) return;
        setGhConfig({
          checked: true,
          configured: Boolean(data.configured),
          missing: Array.isArray(data.missing) ? data.missing : [],
          owner: data.owner,
          repo: data.repo,
        });
      })
      .catch(() => {
        if (!cancelled) {
          setGhConfig({
            checked: true,
            configured: false,
            missing: ['GITHUB_TOKEN', 'GITHUB_OWNER', 'GITHUB_REPO'],
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-recover active (or latest finished) batch directly from GitHub Actions
  // whenever localStorage is empty/cleared or opened on a different browser/device.
  useEffect(() => {
    if (activeBatch) {
      setIsDiscoveringBatch(false);
      return;
    }
    if (justResetRef.current) {
      justResetRef.current = false;
      setIsDiscoveringBatch(false);
      return;
    }

    let cancelled = false;
    const projectIdsParam = PROJECTS.map((p) => p.id).join(',');
    let dismissedBatchId = '';
    try {
      dismissedBatchId = window.localStorage.getItem(DISMISSED_BATCH_KEY) || '';
    } catch {
      dismissedBatchId = '';
    }

    if (!projectIdsParam) {
      setIsDiscoveringBatch(false);
      return;
    }

    setIsDiscoveringBatch(true);
    fetch(
      `/api/github/status?discover=1&projectIds=${encodeURIComponent(projectIdsParam)}${
        dismissedBatchId ? `&dismissedBatchId=${encodeURIComponent(dismissedBatchId)}` : ''
      }`
    )
      .then(async (res) => {
        if (!res.ok) return null;
        return res.json().catch(() => null);
      })
      .then((data) => {
        if (cancelled) return;
        if (data?.ok && data?.foundBatch && data?.batchId && Array.isArray(data?.items) && data.items.length > 0) {
          const items = data.items as JobLiveStatus[];
          const jobs: BatchJobMeta[] = items.map((item, idx) => {
            const project = PROJECTS.find((p) => p.id === item.projectId);
            const tpl = project ? getTemplateById(project.templateId) : null;
            return {
              projectId: item.projectId,
              orderIndex: idx,
              title: project?.title || item.projectId,
              imageUrl: project?.imageUrl || '',
              templateName: tpl?.name || 'Template',
              isImmediateFirst: false,
              plannedPublishAt: item.youtubePublishAt || '',
              dispatchOk: true,
            };
          });

          const recovered: SavedBatch = {
            batchId: String(data.batchId),
            createdAt: typeof data.createdAt === 'string' ? data.createdAt : new Date().toISOString(),
            fps: '60',
            resolution: '1080p',
            motionBlur: false,
            publishMode: 'publish',
            gapHours: 2,
            copyIndex: 0,
            jobs,
          };

          const statusMap: Record<string, JobLiveStatus> = {};
          for (const item of items) {
            statusMap[item.projectId] = item;
          }

          try {
            window.localStorage.setItem(BATCH_STORAGE_KEY, JSON.stringify(recovered));
          } catch {
            // Ignore quota errors
          }

          setStatusByProject(statusMap);
          setActiveVideoIndex(0);
          setActiveBatch(recovered);
        }
      })
      .catch(() => {
        // Non-fatal: fall through cleanly to View 1
      })
      .finally(() => {
        if (!cancelled) setIsDiscoveringBatch(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeBatch]);

  // Poll GitHub Actions status while an active batch has unfinished jobs
  const pollBatchStatus = useCallback(async (batch: SavedBatch) => {
    const dispatchedJobs = batch.jobs.filter((j) => j.dispatchOk);
    if (dispatchedJobs.length === 0) return true;

    const projectIdsParam = dispatchedJobs.map((j) => j.projectId).join(',');
    try {
      const res = await fetch(
        `/api/github/status?batchId=${encodeURIComponent(batch.batchId)}&projectIds=${encodeURIComponent(projectIdsParam)}`
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setPollError(data?.error || 'Could not reach GitHub status endpoint.');
        return false;
      }

      setPollError(null);
      const nextMap: Record<string, JobLiveStatus> = {};
      for (const item of data.items as JobLiveStatus[]) {
        nextMap[item.projectId] = item;
      }
      setStatusByProject((prev) => ({ ...prev, ...nextMap }));

      const allTerminal = dispatchedJobs.every((job) => {
        const st = nextMap[job.projectId];
        return st && (st.stage === 'finished' || st.stage === 'failed');
      });
      return allTerminal;
    } catch {
      setPollError('Temporary network hiccup while checking GitHub progress.');
      return false;
    }
  }, []);

  useEffect(() => {
    if (!activeBatch) return;

    let cancelled = false;

    const tick = async () => {
      const done = await pollBatchStatus(activeBatch);
      if (cancelled || done) return;
      pollTimerRef.current = window.setTimeout(tick, 5000);
    };

    tick();

    return () => {
      cancelled = true;
      if (pollTimerRef.current !== null) {
        window.clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [activeBatch, pollBatchStatus]);

  const allSelected = PROJECTS.length > 0 && selectedIds.length === PROJECTS.length;

  const toggleProject = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(PROJECTS.map((p) => p.id));
    }
  };

  const handleStartBatch = async () => {
    if (selectedIds.length === 0 || isDispatching) return;

    if (publishMode === 'publish' && firstPostMode === 'custom') {
      if (!Number.isFinite(customPublishMs) || customPublishMs < Date.now() + 2 * 60 * 1000) {
        setFirstPostDropdownOpen(true);
        setDispatchError('Choose a first-video publish time at least 2 minutes from now.');
        return;
      }
    }

    setDispatchError(null);
    setFirstPostDropdownOpen(false);
    setIsDispatching(true);

    const batchId = `cc_${Date.now().toString(36)}`;
    const orderedIds = publishMode === 'publish' ? shuffleIds(selectedIds) : [...selectedIds];
    const startMs = Date.now();
    // Custom mode anchors Video 1 to the exact picked timestamp and spaces subsequent videos from it.
    // Default "After 1 min" mode lets Video 1 post ~1 min after export finishes and anchors the rest from a 12-min render buffer.
    const isCustomStart = publishMode === 'publish' && firstPostMode === 'custom';
    const anchorMs = isCustomStart ? customPublishMs : startMs + 12 * 60 * 1000;

    const payloadJobs = orderedIds.map((projectId, idx) => {
      const project = PROJECTS.find((p) => p.id === projectId)!;
      const copy = getCopyForProject(project, copyIndex);
      const isImmediateFirst = publishMode === 'publish' && !isCustomStart && idx === 0;
      const publishAt =
        publishMode === 'publish'
          ? isImmediateFirst
            ? '' // GitHub uploader sets this to finishTime + ~1 min
            : new Date(anchorMs + idx * gapHours * 3600 * 1000).toISOString()
          : '';

      return {
        projectId,
        fps,
        resolution,
        motionBlur,
        publishYouTube: publishMode === 'publish',
        publishAt,
        videoTitle: publishMode === 'publish' ? copy.title : '',
        videoDescription: publishMode === 'publish' ? copy.description : '',
        _meta: {
          project,
          isImmediateFirst,
        },
      };
    });

    try {
      const res = await fetch('/api/github/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId,
          jobs: payloadJobs.map(({ _meta: _omit, ...rest }) => rest),
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok && !data?.results) {
        throw new Error(data?.error || 'Could not trigger GitHub Actions workflow.');
      }

      const resultById = new Map<string, { ok: boolean; error?: string }>();
      for (const r of data?.results || []) {
        resultById.set(r.projectId, { ok: Boolean(r.ok), error: r.error });
      }

      const batchJobs: BatchJobMeta[] = payloadJobs.map((j, idx) => {
        const resInfo = resultById.get(j.projectId) || { ok: false, error: 'No dispatch response.' };
        const tpl = getTemplateById(j._meta.project.templateId);
        return {
          projectId: j.projectId,
          orderIndex: idx,
          title: j._meta.project.title,
          imageUrl: j._meta.project.imageUrl,
          templateName: tpl.name,
          isImmediateFirst: j._meta.isImmediateFirst,
          plannedPublishAt: j.publishAt,
          dispatchOk: resInfo.ok,
          dispatchError: resInfo.error,
        };
      });

      const saved: SavedBatch = {
        batchId: data?.batchId || batchId,
        createdAt: new Date(startMs).toISOString(),
        fps,
        resolution,
        motionBlur,
        publishMode,
        gapHours,
        copyIndex,
        jobs: batchJobs,
      };

      try {
        window.localStorage.removeItem(DISMISSED_BATCH_KEY);
        window.localStorage.setItem(BATCH_STORAGE_KEY, JSON.stringify(saved));
      } catch {
        // Ignore storage quota errors
      }

      setStatusByProject({});
      setActiveVideoIndex(0);
      setActiveBatch(saved);
    } catch (err) {
      setDispatchError(err instanceof Error ? err.message : 'Failed to start exporting batch.');
    } finally {
      setIsDispatching(false);
    }
  };

  const handleResetBatch = () => {
    justResetRef.current = true;
    try {
      if (activeBatch?.batchId) {
        window.localStorage.setItem(DISMISSED_BATCH_KEY, activeBatch.batchId);
      }
      window.localStorage.removeItem(BATCH_STORAGE_KEY);
    } catch {
      // Ignore storage access errors
    }
    if (pollTimerRef.current !== null) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setActiveBatch(null);
    setStatusByProject({});
    setPollError(null);
    setActiveVideoIndex(0);
  };

  const currentJob = useMemo(() => {
    if (!activeBatch) return null;
    return activeBatch.jobs[Math.min(activeVideoIndex, activeBatch.jobs.length - 1)] || null;
  }, [activeBatch, activeVideoIndex]);

  const currentStatus: JobLiveStatus | null = currentJob
    ? statusByProject[currentJob.projectId] || {
        projectId: currentJob.projectId,
        found: false,
        stage: currentJob.dispatchOk ? 'queued' : 'failed',
        progress: 0,
        label: currentJob.dispatchOk
          ? 'Queued on GitHub Actions…'
          : currentJob.dispatchError || 'Failed to dispatch job',
      }
    : null;

  // VIEW 2 — LIVE PROGRESS (replaces View 1 smoothly)
  if (activeBatch && currentJob && currentStatus) {
    const isFinished = currentStatus.stage === 'finished';
    const isFailed = currentStatus.stage === 'failed';
    const isPublishing = currentStatus.stage === 'publishing' || currentStatus.stage === 'uploading-artifact';
    const downloadUrl = currentStatus.artifactId
      ? `/api/github/download?artifactId=${encodeURIComponent(String(currentStatus.artifactId))}&name=${encodeURIComponent(currentStatus.artifactName || currentJob.projectId)}`
      : null;

    return (
      <div className="space-y-4">
        {/* Horizontally scrollable Video 1, Video 2, ... tab strip */}
        <div className="flex w-full items-center gap-2 overflow-x-auto pb-1 no-scrollbar flex-nowrap">
          {activeBatch.jobs.map((job, idx) => {
            const st = statusByProject[job.projectId];
            const active = idx === activeVideoIndex;
            const jobDone = st?.stage === 'finished';
            const jobFailed = st?.stage === 'failed' || !job.dispatchOk;
            return (
              <button
                key={job.projectId}
                type="button"
                onClick={() => setActiveVideoIndex(idx)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-[#07090F] shadow-[0_4px_16px_rgba(255,255,255,0.18)]'
                    : 'border border-white/12 bg-[#0B0F19]/85 text-slate-300 hover:bg-white/[0.08] hover:text-white'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    jobDone
                      ? 'bg-emerald-400'
                      : jobFailed
                        ? 'bg-rose-400'
                        : st?.stage === 'rendering' || st?.stage === 'publishing'
                          ? 'bg-[#FACC15] animate-pulse'
                          : 'bg-[#38BDF8]/70'
                  }`}
                />
                <span>Video {idx + 1}</span>
              </button>
            );
          })}
        </div>

        {/* Active Video Progress Card */}
        <article className="glass-card rounded-[28px] p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs text-[#38BDF8]">Video {activeVideoIndex + 1}</span>
                <span className="text-white/20">·</span>
                <span className="text-xs font-medium text-slate-400">{currentJob.templateName}</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-white truncate">
                {currentJob.title}
              </h2>
              <div className="font-mono text-[11px] text-slate-500 truncate">
                {currentJob.projectId}
              </div>
            </div>
            <img
              src={currentJob.imageUrl}
              alt={currentJob.title}
              className="h-16 w-16 shrink-0 rounded-2xl border border-white/15 object-cover"
            />
          </div>

          {/* Progress bar + percentage readout */}
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#07090F]/65 p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                {isFinished ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                ) : isFailed ? (
                  <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
                ) : (
                  <Loader2 className="h-4 w-4 shrink-0 text-[#FACC15] animate-spin" />
                )}
                <span
                  className={`truncate text-sm font-semibold ${
                    isFinished
                      ? 'text-emerald-400'
                      : isFailed
                        ? 'text-rose-400'
                        : 'text-white'
                  }`}
                >
                  {isFinished
                    ? 'Job Finished'
                    : isPublishing
                      ? 'Publishing / Scheduling'
                      : currentStatus.label}
                </span>
              </div>
              <span className="font-mono text-sm font-bold tabular-nums text-[#FACC15]">
                {Math.max(0, Math.min(100, Math.round(currentStatus.progress)))}%
              </span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-all duration-700 ease-out ${
                  isFinished
                    ? 'bg-emerald-400'
                    : isFailed
                      ? 'bg-rose-500'
                      : 'bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#FACC15]'
                }`}
                style={{ width: `${Math.max(isFailed ? 100 : 3, Math.min(100, currentStatus.progress))}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>{currentStatus.label}</span>
              <span className="font-mono tabular-nums text-slate-300">
                {activeBatch.resolution} · {activeBatch.fps} fps
                {activeBatch.motionBlur ? ' · MB' : ''}
              </span>
            </div>
          </div>

          {/* YouTube Schedule details when Publish Mode is active */}
          {activeBatch.publishMode === 'publish' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#07090F]/50 px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-slate-300">
                <CalendarClock className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                <span>
                  {currentJob.isImmediateFirst ? 'First post: ' : 'Scheduled: '}
                  <strong className="text-white">
                    {formatScheduledTime(
                      currentStatus.youtubePublishAt || currentJob.plannedPublishAt,
                      currentJob.isImmediateFirst
                    )}
                  </strong>
                </span>
              </div>
              {currentStatus.youtubeVideoId && (
                <a
                  href={`https://youtube.com/shorts/${currentStatus.youtubeVideoId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#FACC15] hover:text-white"
                >
                  <span>Open Short</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}

          {pollError && (
            <div className="rounded-2xl border border-amber-400/25 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-200">
              {pollError}
            </div>
          )}

          {/* Individual on-demand Download Video button */}
          <div className="space-y-2.5">
            {downloadUrl ? (
              <a
                href={downloadUrl}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-white py-3.5 text-sm font-semibold text-[#07090F] transition-colors hover:bg-[#FACC15]"
              >
                <Download className="h-4 w-4" />
                <span>Download Video</span>
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="flex w-full items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-3.5 text-sm font-semibold text-slate-500 cursor-not-allowed"
              >
                <Download className="h-4 w-4" />
                <span>{isFailed ? 'No Video Available' : 'Download Video'}</span>
              </button>
            )}

            {currentStatus.runUrl && (
              <a
                href={currentStatus.runUrl}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-1.5 rounded-full border border-white/12 bg-transparent py-2.5 text-xs font-semibold text-slate-300 transition-colors hover:border-white/25 hover:text-white"
              >
                <span>View Run Log</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </article>

        {/* Subtle New Batch / Reset action */}
        <button
          type="button"
          onClick={handleResetBatch}
          className="flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-[#0B0F19]/75 py-3 text-xs font-semibold text-slate-400 transition-colors hover:border-white/25 hover:text-white cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>New Batch / Reset</span>
        </button>
      </div>
    );
  }

  // Checking GitHub Actions for an existing active/recent batch for current projects
  if (isDiscoveringBatch) {
    return (
      <div className="glass-card flex items-center justify-center gap-3 rounded-[28px] px-5 py-10 text-xs font-semibold text-slate-300">
        <Loader2 className="h-4 w-4 animate-spin text-[#38BDF8]" />
        <span>Checking active GitHub exports…</span>
      </div>
    );
  }

  // VIEW 1 — SETUP
  return (
    <div className="space-y-4">
      {ghConfig.checked && !ghConfig.configured && (
        <div className="glass-card flex items-start gap-3 rounded-[24px] border border-amber-400/25 bg-amber-400/[0.06] p-4 text-xs leading-relaxed text-amber-100">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div className="space-y-1">
            <div className="font-semibold text-amber-200">Vercel setup needed</div>
            <p className="text-amber-100/85">
              Add{' '}
              <span className="font-mono text-white">
                {ghConfig.missing.join(', ')}
              </span>{' '}
              in Vercel → Settings → Environment Variables to trigger cloud exports directly from here.
            </p>
          </div>
        </div>
      )}

      {/* 1. Horizontally scrollable project selector (NO View Project button) */}
      <section className="glass-card rounded-[28px] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Select Projects</h2>
            <p className="text-xs text-slate-400">
              <span className="font-mono tabular-nums text-[#FACC15]">{selectedIds.length}</span> of{' '}
              {PROJECTS.length} selected
            </p>
          </div>
          <button
            type="button"
            onClick={handleToggleSelectAll}
            className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              allSelected
                ? 'bg-white text-[#07090F]'
                : 'border border-white/15 bg-white/[0.05] text-white hover:bg-[#FACC15] hover:text-[#07090F]'
            }`}
          >
            {allSelected ? 'Clear All' : 'Select All'}
          </button>
        </div>

        <div className="flex w-full items-stretch gap-3 overflow-x-auto pb-1 no-scrollbar flex-nowrap">
          {PROJECTS.map((project) => {
            const tpl = getTemplateById(project.templateId);
            const selected = selectedIds.includes(project.id);
            return (
              <button
                key={project.id}
                type="button"
                onClick={() => toggleProject(project.id)}
                className={`relative flex w-36 shrink-0 flex-col overflow-hidden rounded-2xl border p-2.5 text-left transition-all cursor-pointer ${
                  selected
                    ? 'border-[#FACC15] bg-[#FACC15]/[0.08] shadow-[0_0_0_1px_rgba(250,204,21,0.35)]'
                    : 'border-white/10 bg-[#07090F]/55 hover:border-white/25'
                }`}
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-xl border border-white/10">
                  <img
                    src={project.imageUrl}
                    alt={project.title}
                    className="h-full w-full object-cover"
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                      selected
                        ? 'border-[#FACC15] bg-[#FACC15] text-[#07090F]'
                        : 'border-white/30 bg-[#07090F]/70 text-transparent'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5 stroke-[3]" />
                  </span>
                </div>
                <div className="mt-2.5 min-w-0 px-0.5">
                  <div className="truncate text-xs font-bold text-white">{project.title}</div>
                  <div className="truncate text-[11px] text-[#38BDF8]">{tpl.name}</div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Render Settings (mirrors export-video.yml, project ID auto-filled) */}
      <section className="glass-card rounded-[28px] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#FACC15]" />
          <h2 className="font-display text-lg font-bold text-white">Render Settings</h2>
        </div>

        {/* FPS */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-400">Frame Rate</div>
          <div className="flex items-center gap-1 rounded-full border border-white/12 bg-[#07090F]/75 p-1">
            {(['60', '30'] as RenderFps[]).map((val) => {
              const active = fps === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setFps(val)}
                  className={`flex-1 rounded-full py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active ? 'bg-white text-[#07090F] shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {val} fps
                </button>
              );
            })}
          </div>
        </div>

        {/* Resolution */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-400">Resolution</div>
          <div className="flex items-center gap-1 rounded-full border border-white/12 bg-[#07090F]/75 p-1">
            {(['1080p', '720p', '360p'] as RenderResolution[]).map((val) => {
              const active = resolution === val;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => setResolution(val)}
                  className={`flex-1 rounded-full py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active ? 'bg-[#2563EB] text-white shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {val}
                </button>
              );
            })}
          </div>
        </div>

        {/* Motion Blur */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-400">Motion Blur</div>
          <div className="flex items-center gap-1 rounded-full border border-white/12 bg-[#07090F]/75 p-1">
            {[
              { value: false, label: 'Off (Faster)' },
              { value: true, label: 'On (180° Shutter)' },
            ].map((opt) => {
              const active = motionBlur === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setMotionBlur(opt.value)}
                  className={`flex-1 rounded-full py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    active ? 'bg-[#FACC15] text-[#07090F] shadow-sm' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. YouTube Publishing Mode + Schedule + Title/Description Preset */}
      <section className="glass-card rounded-[28px] p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-[#38BDF8]" />
            <h2 className="font-display text-lg font-bold text-white">YouTube Publishing</h2>
          </div>
        </div>

        {/* Export & Publish vs Export Only toggle */}
        <div className="flex items-center gap-1 rounded-full border border-white/12 bg-[#07090F]/75 p-1">
          {(
            [
              { id: 'publish', label: 'Export & Publish' },
              { id: 'export-only', label: 'Export Only' },
            ] as Array<{ id: PublishMode; label: string }>
          ).map((mode) => {
            const active = publishMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setPublishMode(mode.id)}
                className={`flex-1 rounded-full py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'bg-white text-[#07090F] shadow-sm' : 'text-slate-400 hover:text-white'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>

        {publishMode === 'publish' && (
          <div className="space-y-4 pt-1">
            {/* Custom First Video Publish Time dropdown */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400">First Video Publish Time</div>
              <button
                type="button"
                onClick={() => setFirstPostDropdownOpen((prev) => !prev)}
                className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-all cursor-pointer ${
                  firstPostDropdownOpen
                    ? 'border-[#38BDF8]/60 bg-[#0B1222]/90 shadow-[0_0_0_1px_rgba(56,189,248,0.25)]'
                    : isCustomTimeTooSoon
                      ? 'border-amber-400/50 bg-[#07090F]/75'
                      : 'border-white/12 bg-[#07090F]/75 hover:border-white/25'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <CalendarClock className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-white">
                      {firstPostMode === 'after-1m'
                        ? 'After 1 minute'
                        : Number.isFinite(customPublishMs)
                          ? formatCompactSchedule(customPublishMs)
                          : 'Pick date & time'}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {firstPostMode === 'after-1m'
                        ? 'Posts automatically right after export finishes'
                        : 'Scheduled start — later videos follow from this time'}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                    firstPostDropdownOpen ? 'rotate-180 text-[#38BDF8]' : ''
                  }`}
                />
              </button>

              {firstPostDropdownOpen && (
                <div className="rounded-2xl border border-white/14 bg-[#0B1222]/95 p-4 shadow-[0_18px_40px_rgba(0,0,0,0.45)] space-y-4">
                  {/* Mode toggle */}
                  <div className="flex items-center gap-1 rounded-full border border-white/10 bg-[#07090F]/80 p-1">
                    {(
                      [
                        { id: 'after-1m', label: 'After 1 min' },
                        { id: 'custom', label: 'Custom date & time' },
                      ] as Array<{ id: FirstPostMode; label: string }>
                    ).map((opt) => {
                      const active = firstPostMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setFirstPostMode(opt.id);
                            setDispatchError(null);
                            if (opt.id === 'after-1m') {
                              setFirstPostDropdownOpen(false);
                            }
                          }}
                          className={`flex-1 rounded-full py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            active ? 'bg-[#38BDF8] text-[#07090F]' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  {firstPostMode === 'custom' && (
                    <div className="space-y-4">
                      {/* Horizontal date chips */}
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-slate-400">Date</div>
                        <div className="flex w-full items-center gap-2 overflow-x-auto pb-1 no-scrollbar flex-nowrap">
                          {dateOptions.map((d) => {
                            const active = customDateKey === d.key;
                            return (
                              <button
                                key={d.key}
                                type="button"
                                onClick={() => setCustomDateKey(d.key)}
                                className={`flex flex-col items-center rounded-2xl border px-3.5 py-2 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                                  active
                                    ? 'border-[#38BDF8] bg-[#38BDF8]/18 text-white shadow-[0_0_0_1px_rgba(56,189,248,0.28)]'
                                    : 'border-white/10 bg-[#07090F]/60 text-slate-300 hover:border-white/25 hover:text-white'
                                }`}
                              >
                                <span className="text-[11px] font-bold">{d.label}</span>
                                <span className="text-[10px] text-slate-400">{d.sub}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Custom Hour / Minute / AM-PM controls */}
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-slate-400">Time</div>
                        <div className="flex items-center justify-between gap-2">
                          {/* Hour stepper */}
                          <div className="flex flex-1 items-center justify-between rounded-2xl border border-white/10 bg-[#07090F]/75 px-2 py-2">
                            <button
                              type="button"
                              aria-label="Decrease hour"
                              onClick={() => setCustomHour12((h) => (h === 1 ? 12 : h - 1))}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/8 text-slate-200 hover:bg-white/15 cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="font-mono text-base font-bold text-white tabular-nums">
                              {String(customHour12).padStart(2, '0')}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase hour"
                              onClick={() => setCustomHour12((h) => (h === 12 ? 1 : h + 1))}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/8 text-slate-200 hover:bg-white/15 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          <span className="font-mono text-lg font-bold text-slate-500">:</span>

                          {/* Minute stepper (5-min steps) */}
                          <div className="flex flex-1 items-center justify-between rounded-2xl border border-white/10 bg-[#07090F]/75 px-2 py-2">
                            <button
                              type="button"
                              aria-label="Decrease minutes"
                              onClick={() => setCustomMinute((m) => (m === 0 ? 55 : m - 5))}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/8 text-slate-200 hover:bg-white/15 cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="font-mono text-base font-bold text-white tabular-nums">
                              {String(customMinute).padStart(2, '0')}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase minutes"
                              onClick={() => setCustomMinute((m) => (m >= 55 ? 0 : m + 5))}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-white/8 text-slate-200 hover:bg-white/15 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {/* AM / PM toggle */}
                          <div className="flex flex-col gap-1 rounded-2xl border border-white/10 bg-[#07090F]/75 p-1">
                            {(['AM', 'PM'] as const).map((period) => {
                              const active = customAmPm === period;
                              return (
                                <button
                                  key={period}
                                  type="button"
                                  onClick={() => setCustomAmPm(period)}
                                  className={`rounded-xl px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                                    active ? 'bg-[#FACC15] text-[#07090F]' : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  {period}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Quick minute presets */}
                        <div className="flex items-center gap-1.5">
                          {[0, 15, 30, 45].map((minVal) => {
                            const active = customMinute === minVal;
                            return (
                              <button
                                key={minVal}
                                type="button"
                                onClick={() => setCustomMinute(minVal)}
                                className={`flex-1 rounded-full py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-white text-[#07090F]'
                                    : 'border border-white/10 bg-[#07090F]/55 text-slate-400 hover:text-white'
                                }`}
                              >
                                :{String(minVal).padStart(2, '0')}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {isCustomTimeTooSoon && (
                        <div className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                          <span>Pick a time at least 2 minutes from now.</span>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isCustomTimeTooSoon}
                        onClick={() => setFirstPostDropdownOpen(false)}
                        className="w-full rounded-full bg-white/12 py-2.5 text-xs font-bold text-white transition-colors hover:bg-white/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        Done
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Horizontally scrollable schedule gap selector (1h, 2h default, 3h) */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400">Spacing Between Posts</div>
              <div className="flex w-full items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar flex-nowrap">
                {([1, 2, 3] as ScheduleGapHours[]).map((hrs) => {
                  const active = gapHours === hrs;
                  return (
                    <button
                      key={hrs}
                      type="button"
                      onClick={() => setGapHours(hrs)}
                      className={`flex-1 rounded-full px-5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#38BDF8] text-[#07090F] shadow-sm'
                          : 'border border-white/12 bg-[#07090F]/60 text-slate-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {hrs} {hrs === 1 ? 'Hour' : 'Hours'}
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] leading-relaxed text-slate-400">
                {firstPostMode === 'after-1m' ? (
                  <>
                    1 random video posts ~1 min after export finishes; the remaining videos schedule every{' '}
                    {gapHours} {gapHours === 1 ? 'hour' : 'hours'} after that.
                  </>
                ) : Number.isFinite(customPublishMs) ? (
                  <>
                    Video 1 posts <span className="font-semibold text-slate-200">{formatCompactSchedule(customPublishMs)}</span>
                    {selectedIds.length > 1 && (
                      <>
                        ; Video 2 follows at{' '}
                        <span className="font-semibold text-slate-200">
                          {formatCompactSchedule(customPublishMs + gapHours * 3600 * 1000)}
                        </span>
                        {selectedIds.length > 2 ? `, then every ${gapHours}h` : ''}
                      </>
                    )}
                    .
                  </>
                ) : (
                  'Pick a start date and time for Video 1.'
                )}
              </p>
            </div>

            {/* Title & Description Preset applied to all selected videos */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-400">Title &amp; Description Preset</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {([0, 1, 2] as CopyPresetIndex[]).map((idx) => {
                  const active = copyIndex === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setCopyIndex(idx)}
                      className={`rounded-2xl border px-3.5 py-3 text-left transition-all cursor-pointer ${
                        active
                          ? 'border-[#FACC15] bg-[#FACC15]/12 text-white shadow-[0_0_0_1px_rgba(250,204,21,0.3)]'
                          : 'border-white/10 bg-[#07090F]/55 text-slate-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <div className="text-xs font-bold">Title {idx + 1} &amp; Desc {idx + 1}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">Applied to all videos</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {dispatchError && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 text-xs text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <span>{dispatchError}</span>
        </div>
      )}

      {/* Wide fully rounded final CTA button */}
      <button
        type="button"
        disabled={selectedIds.length === 0 || isDispatching || isCustomTimeTooSoon}
        onClick={handleStartBatch}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] py-4 text-sm font-bold text-white shadow-[0_10px_28px_rgba(37,99,235,0.35)] transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
      >
        {isDispatching ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Starting Batch…</span>
          </>
        ) : (
          <>
            <Rocket className="h-4 w-4" />
            <span>
              {publishMode === 'publish' ? 'Export & Publish' : 'Export Videos'}
            </span>
          </>
        )}
      </button>
    </div>
  );
}
