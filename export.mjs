import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// Parse CLI args: --project="<id>" --fps="60" --scale="1"
function getArg(name, fallback = '') {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  if (hit) return hit.slice(prefix.length).replace(/^["']|["']$/g, '');
  return fallback;
}

const projectId = getArg('project');
const fps = Math.max(15, Math.min(60, Number(getArg('fps', '60')) || 60));
const scale = Math.max(0.25, Math.min(1, Number(getArg('scale', '1')) || 1));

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
      let filePath = path.join(distDir, decodeURIComponent(urlPath));
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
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
    console.error('Playwright is not installed. Run: npm install -D playwright && npx playwright install --with-deps chromium');
    process.exit(1);
  }

  const outDir = path.resolve(process.cwd(), 'exports');
  const tmpDir = path.resolve(process.cwd(), '.export_tmp', projectId.replace(/[^a-zA-Z0-9_-]/g, '_'));
  fs.mkdirSync(outDir, { recursive: true });
  fs.rmSync(tmpDir, { recursive: true, force: true });
  fs.mkdirSync(tmpDir, { recursive: true });

  const { server, port } = await startStaticServer();
  const baseUrl = `http://127.0.0.1:${port}/?export=${encodeURIComponent(projectId)}`;
  console.log(`[export] Serving dist on ${baseUrl}`);

  const stageWidth = Math.round(1080 * scale);
  const stageHeight = Math.round(1920 * scale);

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
    await page.goto(baseUrl, { waitUntil: 'networkidle' });

    await page.waitForFunction(() => Boolean(window.__STUDIO_EXPORT__?.ready), {
      timeout: 60000,
    });

    const meta = await page.evaluate(() => {
      const b = window.__STUDIO_EXPORT__;
      return {
        duration: b.duration,
        width: b.width,
        height: b.height,
        fps: b.fps,
      };
    });

    const totalFrames = Math.ceil(meta.duration * fps);
    console.log(`[export] Rendering "${projectId}": ${totalFrames} frames @ ${fps} FPS (${stageWidth}x${stageHeight})`);

    // Capture deterministic PNG frames
    for (let i = 0; i < totalFrames; i++) {
      const t = i / fps;
      await page.evaluate((sec) => {
        window.__STUDIO_EXPORT__.setTime(sec);
      }, t);

      const framePath = path.join(tmpDir, `frame_${String(i).padStart(5, '0')}.png`);
      await page.screenshot({
        path: framePath,
        clip: { x: 0, y: 0, width: meta.width, height: meta.height },
      });

      if (i === 0 || i === totalFrames - 1 || (i + 1) % Math.max(1, Math.round(fps)) === 0) {
        console.log(`[export] Frame ${i + 1}/${totalFrames} (${t.toFixed(2)}s)`);
      }
    }

    // Render synced WAV SFX mix via OfflineAudioContext
    console.log('[export] Rendering frame-accurate SFX WAV audio track...');
    const wavBase64 = await page.evaluate(async () => {
      return window.__STUDIO_EXPORT__.renderSfxWavBase64();
    });
    const wavPath = path.join(tmpDir, 'sfx_mix.wav');
    fs.writeFileSync(wavPath, Buffer.from(wavBase64, 'base64'));

    const safeName = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
    const mp4Path = path.join(outDir, `${safeName}_${fps}fps.mp4`);

    const vfArgs = scale < 1 ? ['-vf', `scale=${stageWidth}:${stageHeight}:flags=lanczos`] : [];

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
        '-color_primaries', 'bt709',
        '-color_trc', 'bt709',
        '-colorspace', 'bt709',
        '-c:a', 'aac',
        '-b:a', '192k',
        '-shortest',
        '-movflags', '+faststart',
        mp4Path,
      ],
      { stdio: 'inherit' }
    );

    console.log(`[export] Done! Saved ${mp4Path}`);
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
