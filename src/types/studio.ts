export type TemplateId = 'everest' | 'prism' | 'swiss' | 'neon';

export type MainTab = 'active' | 'projects' | 'vault';

export type VaultTab = 'home' | 'templates' | 'assets' | 'images';

export type QualityMode = 'ultra-smooth' | 'live-3d';

export type SfxFileId =
  | 'cube-turn'
  | 'cube-turn-alt'
  | 'cube-pop'
  | 'cube-land'
  | 'scale-whoosh'
  | 'trapdoor-drop'
  | 'trapdoor-close'
  | 'mosaic-vanish';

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
  name: string;
  exportId: string;
  tagline: string;
  description: string;
  duration: number;
  loopTailSec: number;
  fps: 60;
  width: 1080;
  height: 1920;
  endingStyle: 'Uniform Scale-Down' | 'Scale-Down Block' | 'Trapdoor Drop & Close' | 'Instant Pop-Out';
  cameraBehavior: string;
  mockupImage: string;
  mockupLabel: string;
  referenceVideo: string;
  referenceFileName: string;
  backdrop: StudioBackdrop;
  defaultSeed: number;
  solveMoveCount: number;
  phases: TemplatePhase[];
  usedSfxFiles: SfxFileId[];
  accentHex: string;
}

export interface ProjectSpec {
  id: string;
  title: string;
  templateId: TemplateId;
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
}

export interface PlayableItem {
  kind: 'template' | 'project';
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
