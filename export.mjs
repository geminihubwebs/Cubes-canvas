import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Parse CLI args: --project="<id>" --fps="60" --resolution="1080p" (also supports legacy --scale="1")
function getArg(name, fallback = '') {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length).replace(/^["']|["']$/g, '');
  return fallback;
}

const PORTRAIT_PRESETS = {
  '1080p': { width: 1080, height: 1920, label: '1080p' },
  '720p': { width: 720, height: 1280, label: '720p' },
  '360p': { width: 360, height: 640, label: '360p' },
};

const LANDSCAPE_PRESETS = {
  '1080p': { width: 1920, height: 1080, label: '1080p' },
  '720p': { width: 1280, height: 720, label: '720p' },
  '360p': { width: 640, height: 360, label: '360p' },
};

const projectId = getArg('project');
const fps = Math.max(15, Math.min(60, Number(getArg('fps', '60')) || 60));
const resolutionArg = getArg('resolution').toLowerCase();
const legacyScale = getArg('scale');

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
      deviceScaleFactor: 1,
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
    console.log(`[export] Rendering "${projectId}": ${totalFrames} frames @ ${fps} FPS (${stageWidth}x${stageHeight})`);

    const startMs = Date.now();
    // Capture deterministic PNG frames synced with WebGL completion + compositor frame
    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      await page.evaluate(
        (sec) =>
          new Promise((resolve) => {
            window.__STUDIO_EXPORT__.setTime(sec);
            const canvas = document.querySelector('canvas');
            const gl = canvas?.getContext('webgl2') || canvas?.getContext('webgl');
            if (gl && typeof gl.finish === 'function') gl.finish();
            requestAnimationFrame(() => resolve());
          }),
        t
      );

      const framePath = path.join(tmpDir, `frame_${String(i).padStart(5, '0')}.png`);
      await page.screenshot({
        path: framePath,
        animations: 'disabled',
        clip: { x: 0, y: 0, width: meta.width, height: meta.height },
      });

      if (i === 0 || i === totalFrames - 1 || (i + 1) % Math.max(1, Math.round(fps)) === 0) {
        const elapsedSec = ((Date.now() - startMs) / 1000).toFixed(1);
        console.log(`[export] Frame ${i + 1}/${totalFrames} (${t.toFixed(2)}s) · ${elapsedSec}s elapsed`);
      }
    }

    // Render synced WAV SFX mix via OfflineAudioContext
    console.log('[export] Rendering frame-accurate SFX WAV audio track...');
    const wavBase64 = await page.evaluate(async () => {
      return window.__STUDIO_EXPORT__.renderSfxWavBase64();
    });
    const wavPath = path.join(tmpDir, 'sfx_mix.wav');
    fs.writeFileSync(wavPath, Buffer.from(wavBase64, 'base64'));

    const mp4Path = path.join(outDir, `${safeName}_${fps}fps_${resLabel}.mp4`);
    const vfArgs =
      stageWidth !== meta.width || stageHeight !== meta.height
        ? ['-vf', `scale=${stageWidth}:${stageHeight}:flags=lanczos`]
        : [];

    console.log(`[export] Encoding MP4 -> ${mp4Path}`);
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
        '-crf', '17',
        '-preset', 'medium',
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
