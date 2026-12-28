export type TemplateId = 'everest' | 'prism' | 'swiss' | 'neon' | 'atlas';

export type TemplateFormat = 'shorts' | 'long-form';

export type MainTab = 'active' | 'projects' | 'vault';

export type VaultTab = 'home' | 'templates' | 'assets' | 'images';

export type QualityMode = 'ultra-smooth' | 'live-3d';

export type SfxFileId =
  | 'rubik-crank'
  | 'cube-pop'
  | 'cube-land'
  | 'vortex-exit'
  | 'wave-flip'
  | 'spiral-pop'
  | 'trapdoor-drop'
  | 'trapdoor-close';

export interface SfxAssetInfo {
  id: SfxFileId;
  file: string;
  title: string;
  role: string;
  durationSec: number;
}

export interface SfxCue {
  time: number;
  file: SfxFileId;
  volume: number;
  rate?: number;
  label: string;
}

export interface BgmTrackConfig {
  file: string;
  title: string;
  mood: string;
  /** Volume ratio relative to SFX (30–40%, default 0.35) */
  volume: number;
  fadeInSec: number;
  fadeOutSec: number;
}

export interface StudioBackdrop {
  name: string;
  topHex: string;
  bottomHex: string;
  reflectiveFloor: boolean;
}

export interface TemplatePhase {
  id: string;
  label: string;
  start: number;
  end: number;
  color: string;
  description: string;
}

export interface TemplateSpec {
  id: TemplateId;
  format: TemplateFormat;
  name: string;
  exportId: string;
  tagline: string;
  description: string;
  duration: number;
  loopTailSec: number;
  fps: 60;
  width: number;
  height: number;
  endingStyle:
    | 'Reverse Vortex'
    | 'Rim-Safe Wave Flip-Out'
    | 'Outward Spiral Vanish'
    | 'Uniform Scale-Down'
    | 'Scale-Down Block'
    | 'Trapdoor Drop & Close'
    | 'Instant Pop-Out'
    | 'Grand Zoom-Out & Hold';
  cameraBehavior: string;
  mockupImage: string;
  mockupLabel: string;
  referenceVideo: string;
  referenceFileName: string;
  backdrop: StudioBackdrop;
  defaultSeed: number;
  solveMoveCount: number;
  accentHex: string;
  phases: TemplatePhase[];
  usedSfxFiles: SfxFileId[];
  bgm?: BgmTrackConfig;
}

export type ThumbnailVariant = 'pure-visual' | 'before-after' | 'curiosity-hook';

export interface ThumbnailConcept {
  id: string;
  label: string;
  variant: ThumbnailVariant;
  /** Strictly 2–3 words max for curiosity-hook only — never repeat these words in the title */
  hookText?: string;
  subHint?: string;
  accentHex?: string;
  pairedTitleIndex: 0 | 1 | 2;
}

export interface SocialCopy {
  /** 3 distinct TikTok captions referencing both the image & Rubik's cube solving; each has 5 lowercase hashtags incl. #cubecanvas */
  tiktokCaptions: [string, string, string];
  /** 3 distinct YouTube titles referencing both the image & Rubik's cube solving (never repeating thumbnail hook text!) */
  youtubeTitles: [string, string, string];
  /** 3 descriptions paired 1-to-1 with youtubeTitles (copied separately); each has 5 lowercase hashtags */
  youtubeDescriptions: [string, string, string];
  /** 3 distinct 1280×720 A/B/C YouTube thumbnail concepts (required for Atlas long-form projects) */
  thumbnails?: [ThumbnailConcept, ThumbnailConcept, ThumbnailConcept];
}

export interface ProjectSpec {
  id: string;
  title: string;
  templateId: TemplateId;
  format?: TemplateFormat;
  createdAt: string;
  imageUrl: string;
  imageLabel: string;
  backdrop: StudioBackdrop;
  seed: number;
  duration: number;
  fps: 60 | 30;
  width: number;
  height: number;
  notes?: string;
  socialCopy?: SocialCopy;
  bgm?: BgmTrackConfig;
}

export interface PlayableItem {
  kind: 'template' | 'project';
  format: TemplateFormat;
  id: string;
  title: string;
  subtitle: string;
  templateId: TemplateId;
  imageUrl: string;
  imageLabel: string;
  backdrop: StudioBackdrop;
  seed: number;
  duration: number;
  fps: 60 | 30;
  width: number;
  height: number;
  endingStyle: TemplateSpec['endingStyle'];
  cameraBehavior: string;
  phases: TemplatePhase[];
  usedSfxFiles: SfxFileId[];
  accentHex: string;
  createdAt?: string;
  socialCopy?: SocialCopy;
  bgm?: BgmTrackConfig;
}

export interface StudioExportBridge {
  ready: boolean;
  projectId: string;
  duration: number;
  width: number;
  height: number;
  fps: number;
  setTime: (seconds: number) => void;
  getSfxCues: () => SfxCue[];
  renderSfxWavBase64: () => Promise<string>;
}

declare global {
  interface Window {
    __STUDIO_EXPORT__?: StudioExportBridge;
  }
}
