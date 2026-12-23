import type { SfxAssetInfo, SfxCue, SfxFileId } from '../types/studio';

export const SFX_ASSETS: Record<SfxFileId, SfxAssetInfo> = {
  'cube-turn': {
    id: 'cube-turn',
    file: '/sfx/cube-turn.mp3',
    title: 'Slice Turn Click',
    role: 'Primary 90° center cube face rotation',
    durationSec: 0.21,
  },
  'cube-turn-alt': {
    id: 'cube-turn-alt',
    file: '/sfx/cube-turn-alt.mp3',
    title: 'Slice Turn Click (Alt)',
    role: 'Alternating rotation click for natural feel',
    durationSec: 0.21,
  },
  'cube-pop': {
    id: 'cube-pop',
    file: '/sfx/cube-pop.mp3',
    title: 'Cube Pop-In Snap',
    role: 'Outer ring spawns, inner ring flips & spiral fills',
    durationSec: 0.24,
  },
  'cube-land': {
    id: 'cube-land',
    file: '/sfx/cube-land.mp3',
    title: 'Tray Landing Clack',
    role: 'Falling cube impact inside Prism tray',
    durationSec: 0.29,
  },
  'scale-whoosh': {
    id: 'scale-whoosh',
    file: '/sfx/scale-whoosh.mp3',
    title: 'Scale-Down Whoosh',
    role: 'Everest solid mosaic shrink ending',
    durationSec: 0.65,
  },
  'trapdoor-drop': {
    id: 'trapdoor-drop',
    file: '/sfx/trapdoor-drop.mp3',
    title: 'Trapdoor Drop Thud',
    role: 'Prism mosaic plunging through open bottom',
    durationSec: 0.63,
  },
  'trapdoor-close': {
    id: 'trapdoor-close',
    file: '/sfx/trapdoor-close.mp3',
    title: 'Trapdoor Latch Close',
    role: 'Bottom tray flaps folding flat shut',
    durationSec: 0.31,
  },
  'mosaic-vanish': {
    id: 'mosaic-vanish',
    file: '/sfx/mosaic-vanish.mp3',
    title: 'Instant Pop-Out Cue',
    role: 'Swiss & Neon instant vanish loop cut',
    durationSec: 0.21,
  },
};

export const ALL_SFX_LIST: SfxAssetInfo[] = Object.values(SFX_ASSETS);

const bufferCache = new Map<SfxFileId, AudioBuffer>();
const rawArrayCache = new Map<SfxFileId, ArrayBuffer>();

async function fetchRawBytes(id: SfxFileId): Promise<ArrayBuffer> {
  const cached = rawArrayCache.get(id);
  if (cached) return cached.slice(0);
  const info = SFX_ASSETS[id];
  const res = await fetch(info.file);
  if (!res.ok) {
    throw new Error(`Failed to load SFX asset: ${info.file}`);
  }
  const bytes = await res.arrayBuffer();
  rawArrayCache.set(id, bytes);
  return bytes.slice(0);
}

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private muted = false;
  private volume = 0.85;
  private firedIndices = new Set<number>();
  private lastTime = -1;
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setValueAtTime(m ? 0 : this.volume, this.ctx.currentTime);
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.gainNode = this.ctx.createGain();
      this.gainNode.gain.value = this.muted ? 0 : this.volume;
      this.gainNode.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  public async unlockAndPreload(ids: SfxFileId[] = Object.keys(SFX_ASSETS) as SfxFileId[]): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore autoplay rejection before user gesture.
      }
    }
    if (this.loaded) return;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = (async () => {
      await Promise.all(
        ids.map(async (id) => {
          if (bufferCache.has(id)) return;
          try {
            const raw = await fetchRawBytes(id);
            const decoded = await ctx.decodeAudioData(raw);
            bufferCache.set(id, decoded);
          } catch {
            // Silently ignore if audio decode fails in restricted environments.
          }
        })
      );
      this.loaded = true;
      this.loadingPromise = null;
    })();
    return this.loadingPromise;
  }

  public async playSingle(id: SfxFileId, volume = 0.85, rate = 1): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx || !this.gainNode) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    let buffer = bufferCache.get(id);
    if (!buffer) {
      try {
        const raw = await fetchRawBytes(id);
        buffer = await ctx.decodeAudioData(raw);
        bufferCache.set(id, buffer);
      } catch {
        return;
      }
    }
    const source = ctx.createBufferSource();
    const cueGain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    cueGain.gain.value = Math.max(0, Math.min(1.5, volume));
    source.connect(cueGain);
    cueGain.connect(this.gainNode);
    source.start(0);
  }

  public resetTimeline(time = -1): void {
    this.firedIndices.clear();
    this.lastTime = time;
  }

  public tick(currentTime: number, cues: SfxCue[], isPlaying: boolean): void {
    if (!isPlaying || this.muted) {
      this.lastTime = currentTime;
      return;
    }
    // Loop wrapped or scrubbed backward
    if (currentTime < this.lastTime - 0.05) {
      this.firedIndices.clear();
      this.lastTime = Math.max(-0.01, currentTime - 0.016);
    }
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') {
      this.lastTime = currentTime;
      return;
    }
    const fromT = this.lastTime;
    for (let i = 0; i < cues.length; i++) {
      if (this.firedIndices.has(i)) continue;
      const cue = cues[i];
      if (cue.time >= fromT && cue.time <= currentTime + 0.012) {
        this.firedIndices.add(i);
        const buf = bufferCache.get(cue.file);
        if (buf && this.gainNode) {
          const src = ctx.createBufferSource();
          const g = ctx.createGain();
          src.buffer = buf;
          src.playbackRate.value = cue.rate ?? 1;
          g.gain.value = cue.volume;
          src.connect(g);
          g.connect(this.gainNode);
          src.start(0);
        }
      }
    }
    this.lastTime = currentTime;
  }
}

export const studioAudio = new StudioAudioEngine();

/**
 * Offline deterministic audio mix rendered to 16-bit PCM stereo WAV base64.
 * Used by headless Chromium + export.mjs for frame-accurate MP4 audio.
 */
export async function renderCuesToWavBase64(cues: SfxCue[], durationSec: number): Promise<string> {
  const sampleRate = 44100;
  const totalSamples = Math.max(1, Math.ceil(durationSec * sampleRate));
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);

  const uniqueIds = Array.from(new Set(cues.map((c) => c.file)));
  const decodedMap = new Map<SfxFileId, AudioBuffer>();

  await Promise.all(
    uniqueIds.map(async (id) => {
      try {
        const bytes = await fetchRawBytes(id);
        const buf = await offline.decodeAudioData(bytes);
        decodedMap.set(id, buf);
      } catch {
        // Skip missing buffer
      }
    })
  );

  for (const cue of cues) {
    const buf = decodedMap.get(cue.file);
    if (!buf) continue;
    if (cue.time < 0 || cue.time >= durationSec) continue;
    const src = offline.createBufferSource();
    const g = offline.createGain();
    src.buffer = buf;
    src.playbackRate.value = cue.rate ?? 1;
    g.gain.value = Math.max(0, Math.min(1.5, cue.volume));
    src.connect(g);
    g.connect(offline.destination);
    src.start(cue.time);
  }

  const rendered = await offline.startRendering();
  const wavBuffer = encodeAudioBufferToWav(rendered);
  return arrayBufferToBase64(wavBuffer);
}

function encodeAudioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2 + 44;
  const out = new ArrayBuffer(length);
  const view = new DataView(out);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + buffer.length * numChannels * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, buffer.length * numChannels * 2, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return out;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
