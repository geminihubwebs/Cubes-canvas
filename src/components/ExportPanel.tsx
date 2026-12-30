import { useState } from 'react';
import { Check, ChevronDown, Copy, ExternalLink } from 'lucide-react';
import type { PlayableItem } from '../types/studio';

const GITHUB_ACTIONS_URL = 'https://github.com/YOUR_USERNAME/YOUR_REPO/actions';

interface ExportPanelProps {
  item: PlayableItem;
  sfxHitCount: number;
}

export function ExportPanel({ item, sfxHitCount }: ExportPanelProps) {
  const [copied, setCopied] = useState(false);
  const [openSteps, setOpenSteps] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(item.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = item.id;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <section className="glass-card rounded-[28px] p-5 sm:p-6">
      <div className="space-y-1">
        <h2 className="font-display text-xl font-bold tracking-tight text-white">Export MP4</h2>
        <p className="text-sm text-slate-400">
          Render this video in full quality using GitHub Actions.
        </p>
      </div>

      {/* Full non-truncated Project ID with icon-only copy button */}
      <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#07090F]/75 px-4 py-3">
        <code className="font-mono text-sm text-[#FACC15] break-all select-all">
          {item.id}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? 'Copied project ID' : 'Copy project ID'}
          title={copied ? 'Copied' : 'Copy Project ID'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-200 transition-colors hover:border-[#38BDF8]/60 hover:bg-[#2563EB]/20 hover:text-white cursor-pointer"
        >
          {copied ? <Check className="h-4 w-4 text-[#FACC15]" /> : <Copy className="h-4 w-4" />}
        </button>
      </div>

      {/* Clean export settings preview */}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl border border-white/8 bg-[#07090F]/50 px-4 py-3">
          <div className="text-xs text-slate-400">Resolution</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
            1080p / Native 4K
          </div>
          <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
            {item.width}×{item.height} · {item.width * 2}×{item.height * 2}
          </div>
        </div>
        <div className="rounded-2xl border border-white/8 bg-[#07090F]/50 px-4 py-3">
          <div className="text-xs text-slate-400">Format</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-white">
            MP4 · {item.width > item.height ? '16:9' : '9:16'}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-slate-400">
            H.264 High · CRF 14–15
          </div>
        </div>
        <div className="rounded-2xl border border-white/8 bg-[#07090F]/50 px-4 py-3">
          <div className="text-xs text-slate-400">Duration</div>
          <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-white">
            {item.duration.toFixed(1)}s
          </div>
        </div>
        <div className="rounded-2xl border border-white/8 bg-[#07090F]/50 px-4 py-3">
          <div className="text-xs text-slate-400">Motion Blur</div>
          <div className="mt-0.5 font-mono text-sm font-semibold text-white">
            Off <span className="font-normal text-slate-400">(optional)</span>
          </div>
        </div>
        <div className="col-span-2 rounded-2xl border border-white/8 bg-[#07090F]/50 px-4 py-3">
          <div className="text-xs text-slate-400">Audio</div>
          <div className="mt-0.5 text-sm font-semibold text-white">
            {item.usedSfxFiles.length} Real SFX Files · {sfxHitCount} synced cues (AAC)
          </div>
        </div>
      </div>

      {/* Wide rounded GitHub Actions button */}
      <a
        href={GITHUB_ACTIONS_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_8px_24px_rgba(37,99,235,0.35)] transition-transform hover:brightness-110 active:scale-[0.99]"
      >
        <span>Open GitHub Actions</span>
        <ExternalLink className="h-4 w-4" />
      </a>

      {/* Closed-by-default collapsible instructions dropdown */}
      <div className="mt-3 overflow-hidden rounded-2xl border border-white/10 bg-[#07090F]/45">
        <button
          type="button"
          onClick={() => setOpenSteps((prev) => !prev)}
          aria-expanded={openSteps}
          className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-medium text-slate-200 transition-colors hover:bg-white/[0.03] cursor-pointer"
        >
          <span>Step-by-step instructions</span>
          <ChevronDown
            className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
              openSteps ? 'rotate-180 text-[#FACC15]' : ''
            }`}
          />
        </button>
        {openSteps && (
          <div className="border-t border-white/8 px-4 py-3.5 text-sm leading-relaxed text-slate-300">
            <ol className="list-decimal space-y-2 pl-5">
              <li>Copy the full Project ID above using the copy button.</li>
              <li>Tap <strong className="text-white">Open GitHub Actions</strong> to open your repository Actions tab.</li>
              <li>Select <strong className="text-white">Export Video to MP4</strong> and click <strong className="text-white">Run workflow</strong>.</li>
              <li>Paste the Project ID into <code className="font-mono text-xs text-[#FACC15]">project_id</code>, keep FPS at <strong className="text-white">60</strong>, pick <strong className="text-white">1080p</strong> or native <strong className="text-white">4K</strong> for <code className="font-mono text-xs text-[#FACC15]">resolution</code>, and leave <code className="font-mono text-xs text-[#FACC15]">motion_blur</code> at <strong className="text-white">false</strong> (or set <strong className="text-white">true</strong> for smoother fast spins).</li>
              <li>Once finished, download the rendered H.264 MP4 artifact (saved for 14 days).</li>
            </ol>
          </div>
        )}
      </div>
    </section>
  );
}
