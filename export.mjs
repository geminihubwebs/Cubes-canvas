import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Fail-safe live progress reporter using a dedicated GitHub Check Run when running in GitHub Actions.
// No-op locally (or when env vars are absent).
function createLiveProgressReporter() {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const repoFull = (process.env.GITHUB_REPOSITORY || '').trim();
  const headSha = (process.env.GITHUB_SHA || '').trim();
  const checkName = (process.env.PROGRESS_CHECK_NAME || '').trim();

  if (!token || !repoFull || !headSha || !checkName || !repoFull.includes('/')) {
    return {
      start: async () => {},
      report: () => {},
      finish: async () => {},
    };
  }

  const baseUrl = `https://api.github.com/repos/${repoFull}/check-runs`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'cube-canvas-progress-reporter',
  };

  let checkRunId = null;
  let lastSentAt = 0;
  let inflight = null;

  const formatBody = (payload, status, conclusion) => {
    const title =
      payload.stage === 'rendering'
        ? `Frame ${payload.frame}/${payload.total} (${payload.pct}%)`
        : payload.stage === 'sfx'
          ? 'Rendering SFX audio…'
          : payload.stage === 'encoding'
            ? 'Encoding MP4…'
            : payload.stage === 'done'
              ? payload.title || 'Render complete'
              : payload.stage === 'failed'
                ? 'Render failed'
                : 'Starting render…';
    const summary = `CC_PROGRESS ${JSON.stringify(payload)}`;
    const body = {
      output: {
        title,
        summary,
      },
    };
    if (status) body.status = status;
    if (conclusion) body.conclusion = conclusion;
    return body;
  };

  const patchRun = async (payload, status, conclusion) => {
    if (!checkRunId) return;
    try {
      await fetch(`${baseUrl}/${checkRunId}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify(formatBody(payload, status, conclusion)),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Never let progress telemetry fail a video export
    }
  };

  return {
    start: async (totalFrames) => {
      try {
        const res = await fetch(baseUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            name: checkName,
            head_sha: headSha,
            status: 'in_progress',
            ...formatBody({ stage: 'rendering', pct: 0, frame: 0, total: totalFrames, elapsedSec: 0 }),
          }),
          signal: AbortSignal.timeout(4000),
        });
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data?.id) checkRunId = data.id;
          lastSentAt = Date.now();
        }
      } catch {
        // Non-fatal
      }
    },
    report: (payload, force = false) => {
      if (!checkRunId) return;
      const now = Date.now();
      if (!force && now - lastSentAt < 3000) return;
      lastSentAt = now;
      inflight = patchRun(payload, 'in_progress');
    },
    finish: async (ok, payload) => {
      if (!checkRunId) return;
      if (inflight) {
        await inflight.catch(() => {});
        inflight = null;
      }
      await patchRun(payload, 'completed', ok ? 'success' : 'failure');
    },
  };
}

// Parse CLI args: --project="<id>" --fps="60" --resolution="1080p" --motion-blur="false" (also supports legacy --scale="1")
function getArg(name, fallback = '') {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length).replace(/^["']|["']$/g, '');
  return fallback;
}

const PORTRAIT_PRESETS = {
  '1080p': { width: 1080, height: 1920, label: '1080p', dpr: 1 },
  '720p': { width: 720, height: 1280, label: '720p', dpr: 1 },
  '360p': { width: 360, height: 640, label: '360p', dpr: 1 },
};

const LANDSCAPE_PRESETS = {
  '1080p': { width: 1920, height: 1080, label: '1080p', dpr: 1 },
  '720p': { width: 1280, height: 720, label: '720p', dpr: 1 },
  '360p': { width: 640, height: 360, label: '360p', dpr: 1 },
};

const projectId = getArg('project');
const fps = Math.max(15, Math.min(60, Number(getArg('fps', '60')) || 60));
const resolutionArg = getArg('resolution').toLowerCase();
const legacyScale = getArg('scale');
const motionBlurArg = getArg('motion-blur', 'false').toLowerCase();
const motionBlur = motionBlurArg === 'true' || motionBlurArg === '1' || motionBlurArg === 'yes';
const captureDpr = 1;

if (!projectId) {
  console.error('Error: --project="<project_id>" is required.');
  process.exit(1);
}

const distDir = path.resolve(process.cwd(), 'dist');
if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('Error: dist/index.html not found. Run "npm run build" first.');
  process.exit(1);
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mp4': 'video/mp4',
  '.woff2': 'font/woff2',
};

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const safePath = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.(\/|\\|$))+/, '');
      let filePath = path.join(distDir, safePath);
      const exists = fs.existsSync(filePath) && !fs.statSync(filePath).isDirectory();

      if (!exists) {
        // Return true 404 for missing static assets instead of HTML
        if (path.extname(urlPath)) {
          res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
          res.end(`Not found: ${urlPath}`);
          return;
        }
        filePath = path.join(distDir, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

async function run() {
  let chromium;
  try {
    ({ chromium } = require('playwright'));
  } catch {
    console.error('Playwright is not installed. Run: npm install --no-save --legacy-peer-deps playwright && npx playwright install --with-deps chromium');
    process.exit(1);
  }

  const outDir = path.resolve(process.cwd(), 'exports');
  const safeName = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const tmpDir = path.resolve(process.cwd(), '.export_tmp', safeName);
  fs.mkdirSync(outDir, { recursive: true });
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}/?export=${encodeURIComponent(projectId)}`;
  console.log(`[export] Serving dist on ${baseUrl}`);

  const browser = await chromium.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1080, height: 1920 },
      deviceScaleFactor: captureDpr,
    });
    const page = await context.newPage();

    page.on('pageerror', (err) => console.error('[pageerror]', err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.error('[browser error]', msg.text());
      }
    });
    page.on('requestfailed', (req) => {
      const url = req.url();
      // Ignore external font blocking inside isolated CI runners
      if (url.startsWith(`http://127.0.0.1:${port}`)) {
        console.error('[requestfailed]', url, req.failure()?.errorText || '');
      }
    });

    await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

    await page.waitForFunction(
      () => Boolean(window.__STUDIO_EXPORT__?.ready || window.__STUDIO_EXPORT_ERROR__),
      { timeout: 90000 }
    );

    const exportError = await page.evaluate(() => window.__STUDIO_EXPORT_ERROR__ || null);
    if (exportError) {
      throw new Error(exportError);
    }

    const meta = await page.evaluate(() => {
      const b = window.__STUDIO_EXPORT__;
      return {
        duration: b.duration,
        width: b.width,
        height: b.height,
        fps: b.fps,
      };
    });

    const isLandscape = meta.width > meta.height;
    const presetMap = isLandscape ? LANDSCAPE_PRESETS : PORTRAIT_PRESETS;
    const preset = presetMap[resolutionArg];
    const scaleFactor = Math.max(0.25, Math.min(1, Number(legacyScale || '1') || 1));
    const stageWidth = preset
      ? preset.width
      : Math.round((meta.width * scaleFactor) / 2) * 2;
    const stageHeight = preset
      ? preset.height
      : Math.round((meta.height * scaleFactor) / 2) * 2;
    const resLabel = preset ? preset.label : `${stageWidth}x${stageHeight}`;

    if (meta.width !== 1080 || meta.height !== 1920) {
      await page.setViewportSize({ width: meta.width, height: meta.height });
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
          )
      );
    }

    const totalFrames = Math.ceil(meta.duration * fps);
    const nativePixelW = meta.width * captureDpr;
    const nativePixelH = meta.height * captureDpr;
    console.log(
      `[export] Rendering "${projectId}": ${totalFrames} frames @ ${fps} FPS (${stageWidth}x${stageHeight}, dpr=${captureDpr}, motionBlur=${motionBlur})`
    );

    if (motionBlur) {
      // Prepare persistent offscreen accumulation canvas matching exact native backing resolution
      await page.evaluate(() => {
        const src = document.querySelector('canvas');
        if (!src) throw new Error('WebGL canvas not found for motion blur accumulation.');
        const acc = document.createElement('canvas');
        acc.width = src.width;
        acc.height = src.height;
        const scratch = document.createElement('canvas');
        scratch.width = src.width;
        scratch.height = src.height;
        window.__MB_STATE__ = {
          acc,
          accCtx: acc.getContext('2d', { willReadFrequently: true }),
          scratch,
          scratchCtx: scratch.getContext('2d', { willReadFrequently: true }),
          sum: new Float32Array(src.width * src.height * 3),
        };
      });
    }

    const startMs = Date.now();
    const progress = createLiveProgressReporter();
    await progress.start(totalFrames);
    let exportSucceeded = false;
    try {
    // Capture deterministic PNG frames synced with WebGL completion + compositor frame
    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      const framePath = path.join(tmpDir, `frame_${String(i).padStart(5, '0')}.png`);

      if (motionBlur) {
        const dataUrl = await page.evaluate(
          ({ sec, outFps, duration }) =>
            new Promise((resolve) => {
              const samples = 5;
              // 180-degree shutter centered on current frame time (spans 50% of one frame interval)
              const halfShutter = 0.25 / outFps;
              const src = document.querySelector('canvas');
              const gl = src?.getContext('webgl2') || src?.getContext('webgl');
              const st = window.__MB_STATE__;
              if (st.acc.width !== src.width || st.acc.height !== src.height) {
                st.acc.width = src.width;
                st.acc.height = src.height;
                st.scratch.width = src.width;
                st.scratch.height = src.height;
                st.sum = new Float32Array(src.width * src.height * 3);
              }
              const w = src.width;
              const h = src.height;
              const sum = st.sum;
              sum.fill(0);

              const renderOne = (sampleIdx) => {
                const frac = samples > 1 ? sampleIdx / (samples - 1) : 0.5;
                const sampleT = Math.max(0, Math.min(duration, sec + (frac - 0.5) * 2 * halfShutter));
                window.__STUDIO_EXPORT__.setTime(sampleT);
                if (gl && typeof gl.finish === 'function') gl.finish();
                st.scratchCtx.drawImage(src, 0, 0, w, h);
                const imgData = st.scratchCtx.getImageData(0, 0, w, h).data;
                const pixelCount = w * h;
                for (let p = 0; p < pixelCount; p++) {
                  const s4 = p * 4;
                  const s3 = p * 3;
                  sum[s3] += imgData[s4];
                  sum[s3 + 1] += imgData[s4 + 1];
                  sum[s3 + 2] += imgData[s4 + 2];
                }
                if (sampleIdx + 1 < samples) {
                  renderOne(sampleIdx + 1);
                } else {
                  const out = st.accCtx.createImageData(w, h);
                  const d = out.data;
                  const inv = 1 / samples;
                  for (let p = 0; p < pixelCount; p++) {
                    const s4 = p * 4;
                    const s3 = p * 3;
                    d[s4] = Math.min(255, Math.round(sum[s3] * inv));
                    d[s4 + 1] = Math.min(255, Math.round(sum[s3 + 1] * inv));
                    d[s4 + 2] = Math.min(255, Math.round(sum[s3 + 2] * inv));
                    d[s4 + 3] = 255;
                  }
                  st.accCtx.putImageData(out, 0, 0);
                  resolve(st.acc.toDataURL('image/png'));
                }
              };
              renderOne(0);
            }),
          { sec: t, outFps: fps, duration: meta.duration }
        );
        const base64 = dataUrl.slice('data:image/png;base64,'.length);
        fs.writeFileSync(framePath, Buffer.from(base64, 'base64'));
      } else {
        const dataUrl = await page.evaluate((sec) => {
          window.__STUDIO_EXPORT__.setTime(sec);
          const canvas = document.querySelector('canvas');
          if (!canvas) throw new Error('WebGL canvas not found during export.');
          const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
          if (gl && typeof gl.finish === 'function') gl.finish();
          return canvas.toDataURL('image/png');
        }, t);
        const base64 = dataUrl.slice('data:image/png;base64,'.length);
        fs.writeFileSync(framePath, Buffer.from(base64, 'base64'));
      }

      if (i === 0 || i === totalFrames - 1 || (i + 1) % Math.max(1, Math.round(fps)) === 0) {
        const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
        const pct = Math.min(100, Math.round(((i + 1) / totalFrames) * 100));
        console.log(`[export] Frame ${i + 1}/${totalFrames} (${pct}%) · ${t.toFixed(2)}s · ${elapsedSec}s elapsed`);
        progress.report(
          { stage: 'rendering', pct, frame: i + 1, total: totalFrames, elapsedSec: Number(elapsedSec) },
          i === 0 || i === totalFrames - 1
        );
      }
    }

    // Render synced WAV SFX mix via OfflineAudioContext
    console.log('[export] Rendering frame-accurate SFX WAV audio track...');
    progress.report(
      {
        stage: 'sfx',
        pct: 100,
        frame: totalFrames,
        total: totalFrames,
        elapsedSec: Number(((Date.now() - startMs) / 1000).toFixed(1)),
      },
      true
    );
    const wavBase64 = await page.evaluate(async () => {
      return window.__STUDIO_EXPORT__.renderSfxWavBase64();
    });
    const wavPath = path.join(tmpDir, 'sfx_mix.wav');
    fs.writeFileSync(wavPath, Buffer.from(wavBase64, 'base64'));

    const mp4Suffix = motionBlur ? `_${resLabel}_mb` : `_${resLabel}`;
    const mp4Path = path.join(outDir, `${safeName}_${fps}fps${mp4Suffix}.mp4`);
    const vfArgs =
      stageWidth !== nativePixelW || stageHeight !== nativePixelH
        ? ['-vf', `scale=${stageWidth}:${stageHeight}:flags=lanczos`]
        : [];
    const crfValue = resolutionArg === '1080p' ? '15' : '17';
    const maxRateArgs =
      resolutionArg === '1080p'
        ? ['-level:v', '4.2', '-maxrate', '14M', '-bufsize', '28M']
        : ['-level:v', '4.0', '-maxrate', '8M', '-bufsize', '16M'];

    console.log(`[export] Encoding MP4 -> ${mp4Path} (CRF ${crfValue}, preset slow, player-safe bitrate)`);
    progress.report(
      {
        stage: 'encoding',
        pct: 100,
        frame: totalFrames,
        total: totalFrames,
        elapsedSec: Number(((Date.now() - startMs) / 1000).toFixed(1)),
      },
      true
    );
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-framerate', String(fps),
        '-i', path.join(tmpDir, 'frame_%05d.png'),
        '-i', wavPath,
        ...vfArgs,
        '-c:v', 'libx264',
        '-pix_fmt', 'yuv420p',
        '-profile:v', 'high',
        ...maxRateArgs,
        '-crf', crfValue,
        '-preset', 'slow',
        '-x264-params', 'aq-mode=3:aq-strength=0.9:deblock=-1,-1',
        '-color_range', 'tv',
        '-color_primaries', 'bt709',
        '-color_trc', 'bt709',
        '-colorspace', 'bt709',
        '-c:a', 'aac',
        '-ar', '44100',
        '-ac', '2',
        '-b:a', '192k',
        '-shortest',
        '-movflags', '+faststart',
        mp4Path,
      ],
      { stdio: 'inherit' }
    );

    const sizeMb = (fs.statSync(mp4Path).size / (1024 * 1024)).toFixed(2);
    console.log(`[export] Done! Saved ${mp4Path} (${sizeMb} MB)`);
    exportSucceeded = true;
    await progress.finish(true, {
      stage: 'done',
      pct: 100,
      frame: totalFrames,
      total: totalFrames,
      elapsedSec: Number(((Date.now() - startMs) / 1000).toFixed(1)),
      title: `Render complete (${sizeMb} MB)`,
    });
    } finally {
      if (!exportSucceeded) {
        await progress.finish(false, {
          stage: 'failed',
          pct: 0,
          frame: 0,
          total: totalFrames,
          elapsedSec: Number(((Date.now() - startMs) / 1000).toFixed(1)),
        });
      }
    }
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

run().catch((err) => {
  console.error('[export] Fatal error:', err);
  process.exit(1);
});
