import { getGitHubConfig, ghHeaders, parseJsonBody, sendJson } from '../_github.js';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const ALLOWED_FPS = new Set(['60', '30']);
const ALLOWED_RES = new Set(['1080p', '720p', '360p']);

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const cfg = getGitHubConfig();
  if (!cfg.configured) {
    return sendJson(res, 503, {
      error: `Missing Vercel environment variables: ${cfg.missing.join(', ')}`,
      missing: cfg.missing,
    });
  }

  let body;
  try {
    body = await parseJsonBody(req);
  } catch (err) {
    return sendJson(res, 400, { error: err?.message || 'Invalid request body' });
  }

  const jobs = Array.isArray(body?.jobs) ? body.jobs : [];
  if (jobs.length === 0 || jobs.length > 10) {
    return sendJson(res, 400, { error: 'Provide between 1 and 10 export jobs.' });
  }

  const rawBatchId = String(body?.batchId || `b_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '');
  const batchId = rawBatchId.slice(0, 40) || `b_${Date.now()}`;

  const dispatchUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/workflows/${encodeURIComponent(cfg.workflowFile)}/dispatches`;

  const results = [];

  for (const job of jobs) {
    const projectId = String(job?.projectId || '').trim();
    if (!SAFE_ID_RE.test(projectId)) {
      results.push({ projectId, ok: false, error: 'Invalid project ID format.' });
      continue;
    }

    const fps = String(job?.fps || '60');
    const resolution = String(job?.resolution || '1080p');
    const motionBlur = job?.motionBlur ? 'true' : 'false';
    const publishYouTube = job?.publishYouTube ? 'true' : 'false';

    if (!ALLOWED_FPS.has(fps)) {
      results.push({ projectId, ok: false, error: 'Invalid fps value.' });
      continue;
    }
    if (!ALLOWED_RES.has(resolution)) {
      results.push({ projectId, ok: false, error: 'Invalid resolution value.' });
      continue;
    }

    const inputs = {
      project_id: projectId,
      fps,
      resolution,
      motion_blur: motionBlur,
      publish_youtube: publishYouTube,
      publish_at: String(job?.publishAt || '').slice(0, 64),
      video_title: String(job?.videoTitle || '').slice(0, 100),
      video_description: String(job?.videoDescription || '').slice(0, 4800),
      batch_id: batchId,
    };

    try {
      const ghRes = await fetch(dispatchUrl, {
        method: 'POST',
        headers: {
          ...ghHeaders(cfg.token),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ref: cfg.branch,
          inputs,
        }),
      });

      if (ghRes.ok || ghRes.status === 204) {
        results.push({ projectId, ok: true });
      } else {
        const text = await ghRes.text().catch(() => '');
        results.push({
          projectId,
          ok: false,
          error: `GitHub dispatch failed (HTTP ${ghRes.status})${text ? `: ${text.slice(0, 180)}` : ''}`,
        });
      }
    } catch (err) {
      results.push({ projectId, ok: false, error: err?.message || 'Network error calling GitHub.' });
    }
  }

  const anyOk = results.some((r) => r.ok);
  return sendJson(res, anyOk ? 200 : 502, {
    ok: anyOk,
    batchId,
    results,
  });
}
