import { useEffect, useState } from 'react';
import { Check, Download, Loader2 } from 'lucide-react';
import type { PlayableItem, ThumbnailConcept } from '../types/studio';
import { DEFAULT_ATLAS_THUMBNAILS, generateThumbnailDataUrl } from '../engine/thumbnailGenerator';

interface ThumbnailSectionProps {
  item: PlayableItem;
  concepts?: [ThumbnailConcept, ThumbnailConcept, ThumbnailConcept];
}

export function ThumbnailSection({ item, concepts = DEFAULT_ATLAS_THUMBNAILS }: ThumbnailSectionProps) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setUrls({});
    Promise.all(
      concepts.map(async (concept) => {
        try {
          const dataUrl = await generateThumbnailDataUrl({
            imageUrl: item.imageUrl,
            variant: concept.variant,
            backdrop: item.backdrop,
            accentHex: concept.accentHex || item.accentHex || '#FACC15',
            seed: item.seed,
            hookText: concept.hookText,
          });
          return [concept.id, dataUrl] as const;
        } catch {
          return [concept.id, ''] as const;
        }
      })
    ).then((entries) => {
      if (!active) return;
      const next: Record<string, string> = {};
      for (const [id, url] of entries) {
        if (url) next[id] = url;
      }
      setUrls(next);
    });
    return () => {
      active = false;
    };
  }, [item.id, item.imageUrl, item.backdrop.topHex, item.backdrop.bottomHex, item.accentHex, item.seed, concepts]);

  const handleDownload = (concept: ThumbnailConcept, index: number) => {
    const dataUrl = urls[concept.id];
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${item.id}-thumb-${index + 1}-${concept.variant}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    setDownloadedId(concept.id);
    window.setTimeout(() => {
      setDownloadedId((curr) => (curr === concept.id ? null : curr));
    }, 1800);
  };

  return (
    <section className="glass-card rounded-[28px] p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-white">
            YouTube Thumbnails
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            1280×720 A/B/C test set · JPEG &lt; 2 MB · bottom-right safe
          </p>
        </div>
      </div>

      <div className="flex gap-3.5 overflow-x-auto pb-1 no-scrollbar">
        {concepts.map((concept, idx) => {
          const dataUrl = urls[concept.id];
          const isSaved = downloadedId === concept.id;
          return (
            <div
              key={concept.id}
              className="group relative flex w-72 shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#07090F]/70 sm:w-80"
            >
              {/* 16:9 Thumbnail preview frame */}
              <div className="relative aspect-[16/9] w-full bg-black">
                {dataUrl ? (
                  <img
                    src={dataUrl}
                    alt={`${item.title} — ${concept.label} thumbnail`}
                    className="h-full w-full object-cover"
                    draggable={false}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin" />
                  </div>
                )}

                {/* Download icon pinned in top-right corner */}
                <button
                  type="button"
                  onClick={() => handleDownload(concept, idx)}
                  disabled={!dataUrl}
                  aria-label={isSaved ? `Downloaded ${concept.label} thumbnail` : `Download ${concept.label} thumbnail`}
                  title={isSaved ? 'Downloaded' : 'Download 1280×720 JPEG'}
                  className="absolute right-2.5 top-2.5 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-[#07090F]/80 text-white backdrop-blur-md transition-colors hover:border-[#FACC15]/70 hover:bg-[#07090F] disabled:opacity-40 cursor-pointer"
                >
                  {isSaved ? (
                    <Check className="h-4 w-4 text-[#FACC15]" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                </button>
              </div>

              {/* Clean metadata strip below preview */}
              <div className="space-y-1 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                    Thumb {idx + 1} · {concept.label}
                  </span>
                  {concept.hookText && (
                    <span className="font-mono text-[10px] font-semibold text-[#FACC15]">
                      “{concept.hookText}”
                    </span>
                  )}
                </div>
                {concept.subHint && (
                  <p className="text-[11px] leading-snug text-slate-400">
                    {concept.subHint}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
