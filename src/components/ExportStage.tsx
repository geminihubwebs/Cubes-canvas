import { useEffect, useRef, useState } from 'react';
import { MosaicStage, type MosaicStageHandle } from '../engine/MosaicStage';
import { LongFormStage } from '../engine/LongFormStage';
import { resolvePlayableById } from '../projects';
import { renderCuesToWavBase64 } from '../engine/sfxLibrary';
import type { CompiledChoreography } from '../engine/choreographies';
import type { CompiledAtlasChoreography } from '../engine/longFormChoreography';

interface ExportStageProps {
  projectId: string;
}

/**
 * Hidden bare export stage opened via `?export=<projectId>` inside headless Chromium / Playwright.
 * Renders exact 1080x1920 vertical frame with zero UI chrome and exposes window.__STUDIO_EXPORT__.
 */
export function ExportStage({ projectId }: ExportStageProps) {
  const item = resolvePlayableById(projectId);
  const stageRef = useRef<MosaicStageHandle>(null);
  const timeRef = useRef(0);
  const [choreo, setChoreo] = useState<CompiledChoreography | CompiledAtlasChoreography | null>(null);

  useEffect(() => {
    if (!item) {
      (window as Window & { __STUDIO_EXPORT_ERROR__?: string }).__STUDIO_EXPORT_ERROR__ =
        `Export target not found: "${projectId}". Use template-everest, template-prism, template-swiss, template-neon, template-atlas, or an exact project ID from src/projects/.`;
      return () => {
        delete (window as Window & { __STUDIO_EXPORT_ERROR__?: string }).__STUDIO_EXPORT_ERROR__;
      };
    }
    delete (window as Window & { __STUDIO_EXPORT_ERROR__?: string }).__STUDIO_EXPORT_ERROR__;
    if (!choreo) return;

    window.__STUDIO_EXPORT__ = {
      ready: true,
      projectId: item.id,
      duration: choreo.duration,
      width: item.width,
      height: item.height,
      fps: item.fps,
      setTime: (seconds: number) => {
        timeRef.current = seconds;
        stageRef.current?.setTime(seconds);
      },
      getSfxCues: () => choreo.sfxCues,
      renderSfxWavBase64: async () => {
        return renderCuesToWavBase64(choreo.sfxCues, choreo.duration, item.bgm);
      },
    };

    return () => {
      delete window.__STUDIO_EXPORT__;
    };
  }, [item, choreo, projectId]);

  if (!item) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-black text-sm text-white">
        Export target not found: {projectId}
      </div>
    );
  }

  return (
    <div
      style={{
        width: `${item.width}px`,
        height: `${item.height}px`,
        margin: 0,
        padding: 0,
        overflow: 'hidden',
        background: '#000',
      }}
    >
      {item.format === 'long-form' ? (
        <LongFormStage
          ref={stageRef}
          item={item}
          timeRef={timeRef}
          isPlaying={false}
          qualityMode="live-3d"
          forceFullQuality
          onReady={(c) => {
            setChoreo(c);
            stageRef.current?.setTime(0);
          }}
          className="w-full h-full"
        />
      ) : (
        <MosaicStage
          ref={stageRef}
          item={item}
          timeRef={timeRef}
          isPlaying={false}
          qualityMode="live-3d"
          forceFullQuality
          onReady={(c) => {
            setChoreo(c);
            stageRef.current?.setTime(0);
          }}
          className="w-full h-full"
        />
      )}
    </div>
  );
}
