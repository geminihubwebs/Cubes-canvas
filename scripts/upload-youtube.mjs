import fs from 'node:fs';
import path from 'node:path';

/**
 * YouTube Data API v3 resumable video uploader for GitHub Actions.
 * Uses only Node 22 built-in fetch + fs (zero extra npm packages).
 *
 * Required secrets in GitHub Actions:
 *   YT_CLIENT_ID
 *   YT_CLIENT_SECRET
 *   YT_REFRESH_TOKEN
 */

function requiredEnv(name) {
  const val = (process.env[name] || '').trim();
  if (!val) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return val;
}

function extractTags(description) {
  const matches = (description || '').match(/#[a-zA-Z0-9_]+/g) || [];
  const seen = new Set();
  const tags = [];
  let totalLen = 0;

  for (const raw of matches) {
    const clean = raw.slice(1).toLowerCase();
    if (!clean || seen.has(clean)) continue;
    if (totalLen + clean.length + 1 > 460) break;
    seen.add(clean);
    tags.push(clean);
    totalLen += clean.length + 1;
  }

  for (const base of ['rubikscube', 'mosaic', 'shorts', 'cubecanvas']) {
    if (!seen.has(base) && totalLen + base.length + 1 <= 480) {
      seen.add(base);
      tags.push(base);
      totalLen += base.length + 1;
    }
  }
  return tags;
}

function computePublishAtIso(rawPublishAt) {
  const minFutureMs = Date.now() + 65 * 1000; // Always at least ~1 minute ahead
  const trimmed = (rawPublishAt || '').trim();
  if (!trimmed) {
    return new Date(minFutureMs).toISOString();
  }
  const parsed = Date.parse(trimmed);
  if (!Number.isFinite(parsed) || parsed < minFutureMs) {
    return new Date(minFutureMs).toISOString();
  }
  return new Date(parsed).toISOString();
}

function findMp4File() {
  const explicit = (process.env.MP4_PATH || '').trim();
  if (explicit && fs.existsSync(explicit)) return explicit;

  const exportsDir = path.resolve(process.cwd(), 'exports');
  if (!fs.existsSync(exportsDir)) {
    throw new Error('exports/ directory not found.');
  }
  const files = fs
    .readdirSync(exportsDir)
    .filter((f) => f.toLowerCase().endsWith('.mp4'))
    .map((f) => path.join(exportsDir, f))
    .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);

  if (files.length === 0) {
    throw new Error('No .mp4 file found inside exports/.');
  }
  return files[0];
}

async function getAccessToken({ clientId, clientSecret, refreshToken }) {
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    const errText = data.error_description || data.error || `HTTP ${res.status}`;
    throw new Error(`Failed to refresh YouTube OAuth token: ${errText}`);
  }
  return data.access_token;
}

function appendStepSummary(markdown) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (!summaryPath) return;
  try {
    fs.appendFileSync(summaryPath, `${markdown}\n`);
  } catch {
    // Non-fatal
  }
}

async function run() {
  const clientId = requiredEnv('YT_CLIENT_ID');
  const clientSecret = requiredEnv('YT_CLIENT_SECRET');
  const refreshToken = requiredEnv('YT_REFRESH_TOKEN');

  const mp4Path = findMp4File();
  const stat = fs.statSync(mp4Path);
  const sizeMb = (stat.size / (1024 * 1024)).toFixed(2);

  const projectId = (process.env.PROJECT_ID || 'Cube Canvas').trim();
  const title = ((process.env.VIDEO_TITLE || '').trim() || `Cube Canvas — ${projectId} #shorts`).slice(0, 100);
  const description = (
    (process.env.VIDEO_DESCRIPTION || '').trim() ||
    `3D Rubik's Cube mosaic built in Cube Canvas. #cubecanvas #rubikscube #mosaic #satisfying #shorts`
  ).slice(0, 5000);
  const categoryId = (process.env.CATEGORY_ID || '24').trim() || '24'; // 24 = Entertainment
  const publishAt = computePublishAtIso(process.env.PUBLISH_AT);
  const tags = extractTags(description);

  console.log(`[youtube] Uploading ${path.basename(mp4Path)} (${sizeMb} MB)`);
  console.log(`[youtube] Title: ${title}`);
  console.log(`[youtube] Scheduled publishAt: ${publishAt}`);

  const accessToken = await getAccessToken({ clientId, clientSecret, refreshToken });

  const metadata = {
    snippet: {
      title,
      description,
      tags,
      categoryId,
      defaultLanguage: 'en',
    },
    status: {
      privacyStatus: 'private',
      publishAt,
      selfDeclaredMadeForKids: false,
    },
  };

  // Step 1: Start resumable upload session
  const initRes = await fetch(
    'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Length': String(stat.size),
        'X-Upload-Content-Type': 'video/mp4',
      },
      body: JSON.stringify(metadata),
    }
  );

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => '');
    throw new Error(`YouTube resumable init failed (HTTP ${initRes.status}): ${errText}`);
  }

  const uploadUrl = initRes.headers.get('location');
  if (!uploadUrl) {
    throw new Error('YouTube resumable init response did not include a Location upload URL.');
  }

  // Step 2: Upload MP4 bytes
  const fileBytes = fs.readFileSync(mp4Path);
  const uploadRes = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Length': String(stat.size),
      'Content-Type': 'video/mp4',
    },
    body: fileBytes,
  });

  const uploadJson = await uploadRes.json().catch(() => ({}));
  if (!uploadRes.ok || !uploadJson.id) {
    const errDetail = uploadJson?.error?.message || `HTTP ${uploadRes.status}`;
    throw new Error(`YouTube video upload failed: ${errDetail}`);
  }

  const videoId = uploadJson.id;
  const watchUrl = `https://youtube.com/shorts/${videoId}`;
  console.log(`[youtube] PUBLISHED_OK videoId=${videoId} publishAt=${publishAt}`);
  console.log(`[youtube] Video URL: ${watchUrl}`);

  appendStepSummary(
    [
      '### YouTube Upload Complete',
      `- **Video ID:** \`${videoId}\``,
      `- **URL:** ${watchUrl}`,
      `- **Scheduled publishAt:** \`${publishAt}\``,
      `- **Title:** ${title}`,
      '',
      '> Note: If your Google Cloud OAuth project is still awaiting YouTube API verification, YouTube keeps uploaded videos locked to Private until approved.',
    ].join('\n')
  );
}

run().catch((err) => {
  console.error('[youtube] Fatal error:', err?.message || err);
  process.exit(1);
});
