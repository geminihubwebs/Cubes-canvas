import type { BgmTrackConfig, SfxAssetInfo, SfxCue, SfxFileId } from '../types/studio';

export const SFX_ASSETS: Record<SfxFileId, SfxAssetInfo> = {
  'rubik-crank': {
    id: 'rubik-crank',
    file: '/sfx/rubik-crank.mp3',
    title: 'Rubik Crank',
    role: 'Single 90° center cube solve rotation',
    durationSec: 0.29,
  },
  'cube-pop': {
    id: 'cube-pop',
    file: '/sfx/cube-pop.mp3',
    title: 'Cube Pop-In Snap',
    role: 'Crisp plastic snap on ring spawns, flips & spiral fills',
    durationSec: 0.1,
  },
  'cube-land': {
    id: 'cube-land',
    file: '/sfx/cube-land.mp3',
    title: 'Tray Landing Clack',
    role: 'Clean matte-tray thock on cube drops & slam bounce',
    durationSec: 0.18,
  },
  'vortex-exit': {
    id: 'vortex-exit',
    file: '/sfx/vortex-exit.mp3',
    title: 'Vortex Suction',
    role: 'Full-length rising vortex suction & collapse pop for Everest',
    durationSec: 0.52,
  },
  'wave-flip': {
    id: 'wave-flip',
    file: '/sfx/wave-flip.mp3',
    title: 'Wave Flip Cascade',
    role: 'Swiss diagonal mechanical plastic flip-out ending',
    durationSec: 0.5,
  },
  'spiral-pop': {
    id: 'spiral-pop',
    file: '/sfx/spiral-pop.mp3',
    title: 'Spiral Pop Ripple',
    role: 'Neon outward ascending plastic pop ending',
    durationSec: 0.44,
  },
  'trapdoor-drop': {
    id: 'trapdoor-drop',
    file: '/sfx/trapdoor-drop.mp3',
    title: 'Trapdoor Drop Thud',
    role: 'Hollow trapdoor drop with warm room echo',
    durationSec: 0.91,
  },
  'trapdoor-close': {
    id: 'trapdoor-close',
    file: '/sfx/trapdoor-close.mp3',
    title: 'Trapdoor Latch Close',
    role: 'Damped bottom tray flaps closing shut',
    durationSec: 0.55,
  },
};

export const ALL_SFX_LIST: SfxAssetInfo[] = Object.values(SFX_ASSETS);

const bufferCache = new Map<SfxFileId, AudioBuffer>();
const rawArrayCache = new Map<SfxFileId, ArrayBuffer>();
const bgmBufferCache = new Map<string, AudioBuffer>();
const bgmRawCache = new Map<string, ArrayBuffer>();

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

async function fetchRawBgmBytes(fileUrl: string): Promise<ArrayBuffer> {
  const cached = bgmRawCache.get(fileUrl);
  if (cached) return cached.slice(0);
  const res = await fetch(fileUrl);
  if (!res.ok) {
    throw new Error(`Failed to load BGM asset: ${fileUrl}`);
  }
  const bytes = await res.arrayBuffer();
  bgmRawCache.set(fileUrl, bytes);
  return bytes.slice(0);
}

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private muted = false;
  private volume = 0.85;
  private firedIndices = new Set<number>();
  private lastTime = -1;
  private inFlightLoads = new Map<SfxFileId, Promise<void>>();
  private bgmSource: AudioBufferSourceNode | null = null;
  private bgmGain: GainNode | null = null;
  private activeBgmFile: string | null = null;
  private lastBgmTimeline = -1;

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

  public async unlockAndPreload(
    ids: SfxFileId[] = Object.keys(SFX_ASSETS) as SfxFileId[],
    bgm?: BgmTrackConfig
  ): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Ignore autoplay rejection before user gesture.
      }
    }
    if (bgm) {
      void this.preloadBgm(bgm.file);
    }
    // Always ensure both requested IDs and the full lightweight 8-file SFX library (74 KB total)
    // are decoded so switching between Everest, Prism, Swiss, Neon, and Atlas never plays silently.
    const allIds = Array.from(new Set([...ids, ...(Object.keys(SFX_ASSETS) as SfxFileId[])]));
    await Promise.all(
      allIds.map(async (id) => {
        if (bufferCache.has(id)) return;
        const existing = this.inFlightLoads.get(id);
        if (existing) return existing;
        const task = (async () => {
          try {
            const raw = await fetchRawBytes(id);
            const decoded = await ctx.decodeAudioData(raw);
            bufferCache.set(id, decoded);
          } catch {
            // Silently ignore if audio decode fails in restricted environments.
          } finally {
            this.inFlightLoads.delete(id);
          }
        })();
        this.inFlightLoads.set(id, task);
        return task;
      })
    );
  }

  public async preloadBgm(fileUrl: string): Promise<AudioBuffer | null> {
    if (bgmBufferCache.has(fileUrl)) return bgmBufferCache.get(fileUrl)!;
    const ctx = this.ensureContext();
    if (!ctx) return null;
    try {
      const raw = await fetchRawBgmBytes(fileUrl);
      const decoded = await ctx.decodeAudioData(raw);
      bgmBufferCache.set(fileUrl, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  public stopBgm(): void {
    if (this.bgmSource) {
      try {
        this.bgmSource.stop();
      } catch {
        // Ignore already-stopped source
      }
      this.bgmSource.disconnect();
      this.bgmSource = null;
    }
    if (this.bgmGain) {
      this.bgmGain.disconnect();
      this.bgmGain = null;
    }
    this.activeBgmFile = null;
    this.lastBgmTimeline = -1;
  }

  public syncBgm(
    currentTime: number,
    durationSec: number,
    isPlaying: boolean,
    bgm?: BgmTrackConfig
  ): void {
    if (!bgm || !isPlaying || this.muted) {
      this.stopBgm();
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.gainNode || ctx.state !== 'running') {
      return;
    }
    const buf = bgmBufferCache.get(bgm.file);
    if (!buf) {
      // Trigger lazy load; will attach automatically once decoded on a subsequent tick
      void this.preloadBgm(bgm.file);
      return;
    }

    const fadeIn = Math.max(0.01, bgm.fadeInSec || 3);
    const fadeOut = Math.max(0.01, bgm.fadeOutSec || 3);
    const fadeInFactor = Math.min(1, Math.max(0, currentTime / fadeIn));
    const fadeOutFactor = Math.min(1, Math.max(0, (durationSec - currentTime) / fadeOut));
    const targetGain = Math.max(0, Math.min(1, bgm.volume)) * Math.min(fadeInFactor, fadeOutFactor);

    const jumped =
      this.activeBgmFile !== bgm.file ||
      !this.bgmSource ||
      Math.abs(currentTime - this.lastBgmTimeline) > 0.35;

    if (jumped) {
      this.stopBgm();
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = buf;
      src.loop = durationSec > buf.duration;
      g.gain.setValueAtTime(targetGain, ctx.currentTime);
      src.connect(g);
      g.connect(this.gainNode);
      const offset = Math.max(0, currentTime % buf.duration);
      src.start(0, offset);
      this.bgmSource = src;
      this.bgmGain = g;
      this.activeBgmFile = bgm.file;
    } else if (this.bgmGain) {
      this.bgmGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.03);
    }

    this.lastBgmTimeline = currentTime;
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
    this.lastBgmTimeline = -1;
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
        } else if (!buf) {
          // Safety net: kick off decode immediately if a cue somehow fired before preload finished
          void this.unlockAndPreload([cue.file]);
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
export async function renderCuesToWavBase64(
  cues: SfxCue[],
  durationSec: number,
  bgm?: BgmTrackConfig
): Promise<string> {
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

  // Mix mood-matched background music with exact fade-in and fade-out ramps
  if (bgm && bgm.volume > 0) {
    try {
      const bgmBytes = await fetchRawBgmBytes(bgm.file);
      const bgmBuf = await offline.decodeAudioData(bgmBytes);
      const bgmSrc = offline.createBufferSource();
      const bgmGain = offline.createGain();
      bgmSrc.buffer = bgmBuf;
      bgmSrc.loop = durationSec > bgmBuf.duration;

      const vol = Math.max(0, Math.min(1, bgm.volume));
      const fadeIn = Math.min(durationSec * 0.45, Math.max(0.05, bgm.fadeInSec || 3));
      const fadeOut = Math.min(durationSec * 0.45, Math.max(0.05, bgm.fadeOutSec || 3));
      const fadeOutStart = Math.max(fadeIn, durationSec - fadeOut);

      bgmGain.gain.setValueAtTime(0, 0);
      bgmGain.gain.linearRampToValueAtTime(vol, fadeIn);
      bgmGain.gain.setValueAtTime(vol, fadeOutStart);
      bgmGain.gain.linearRampToValueAtTime(0, durationSec);

      bgmSrc.connect(bgmGain);
      bgmGain.connect(offline.destination);
      bgmSrc.start(0);
      bgmSrc.stop(durationSec);
    } catch {
      // Skip missing BGM track cleanly without breaking SFX export
    }
  }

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
