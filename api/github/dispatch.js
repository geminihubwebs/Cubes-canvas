import { getGitHubConfig, ghHeaders, parseJsonBody, sendJson } from '../_github.js';

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const ALLOWED_FPS = new Set(['60', '30']);
const ALLOWED_RES = new Set(['1080p', '720p', '360p']);

async function inspectWorkflowTarget(cfg) {
  const base = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
  const target = `${cfg.owner}/${cfg.repo}`;

  try {
    const repoRes = await fetch(base, { headers: ghHeaders(cfg.token) });
    if (repoRes.status === 404) {
      return {
        workflowId: null,
        error: `GitHub cannot find repository "${target}" (or your GITHUB_TOKEN cannot access it). Check GITHUB_OWNER and GITHUB_REPO in Vercel, and confirm the token includes "${target}" with Actions (Read & write).`,
      };
    }
    if (repoRes.status === 401) {
      return {
        workflowId: null,
        error: `GITHUB_TOKEN was rejected by GitHub (HTTP 401). Generate a fresh token and update it in Vercel.`,
      };
    }

    const repoData = repoRes.ok ? await repoRes.json().catch(() => null) : null;
    const defaultBranch = repoData?.default_branch || 'main';

    const wfRes = await fetch(`${base}/actions/workflows`, { headers: ghHeaders(cfg.token) });
    if (!wfRes.ok) {
      return {
        workflowId: null,
        error: `Repository "${target}" exists (default branch: ${defaultBranch}), but GitHub refused workflow access (HTTP ${wfRes.status}). Make sure GITHUB_TOKEN has "Actions: Read and write" permission.`,
      };
    }

    const wfData = await wfRes.json().catch(() => null);
    const workflows = Array.isArray(wfData?.workflows) ? wfData.workflows : [];
    const wfList = workflows
      .map((w) => w.path?.replace(/^\.github\/workflows\//, '') || w.name)
      .filter(Boolean);

    const exactMatch = workflows.find(
      (w) => String(w.path || '').toLowerCase() === `.github/workflows/${cfg.workflowFile.toLowerCase()}`
    );

    if (!exactMatch) {
      const foundText = wfList.length > 0 ? wfList.join(', ') : 'none';
      return {
        workflowId: null,
        error: `Workflow "${cfg.workflowFile}" was not found on "${target}" (default branch: ${defaultBranch}; found: ${foundText}). Make sure .github/workflows/${cfg.workflowFile} is pushed to GitHub.`,
      };
    }

    if (exactMatch.state && exactMatch.state !== 'active') {
      return {
        workflowId: null,
        error: `Workflow "${cfg.workflowFile}" exists on "${target}", but its state is "${exactMatch.state}". Enable it in GitHub Actions first.`,
      };
    }

    if (cfg.branch !== defaultBranch) {
      return {
        workflowId: exactMatch.id || null,
        error: `Workflow "${cfg.workflowFile}" exists on "${target}" (default branch: "${defaultBranch}"), but Vercel GITHUB_BRANCH is set to "${cfg.branch}".`,
      };
    }

    return {
      workflowId: exactMatch.id || null,
      error: `Workflow "${cfg.workflowFile}" exists on "${target}", so GitHub rejected dispatch due to token permissions. Ensure GITHUB_TOKEN has "Actions: Read and write" (fine-grained) or "repo" + "workflow" (classic) scope.`,
    };
  } catch {
    return {
      workflowId: null,
      error: `GitHub dispatch failed (HTTP 404) for "${target}" (${cfg.workflowFile}, branch: ${cfg.branch}). Check Vercel GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH, and that GITHUB_TOKEN has Actions write access.`,
    };
  }
}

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

  const base = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;
  let dispatchUrl = `${base}/actions/workflows/${encodeURIComponent(cfg.workflowFile)}/dispatches`;
  let cachedInspection = null;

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
      const payload = JSON.stringify({
        ref: cfg.branch,
        inputs,
      });

      let ghRes = await fetch(dispatchUrl, {
        method: 'POST',
        headers: {
          ...ghHeaders(cfg.token),
          'Content-Type': 'application/json',
        },
        body: payload,
      });

      // On 404, inspect repo/workflows once and retry by numeric workflow ID if found
      if (ghRes.status === 404) {
        if (!cachedInspection) {
          cachedInspection = await inspectWorkflowTarget(cfg);
        }
        if (cachedInspection.workflowId) {
          const fallbackUrl = `${base}/actions/workflows/${cachedInspection.workflowId}/dispatches`;
          const retryRes = await fetch(fallbackUrl, {
            method: 'POST',
            headers: {
              ...ghHeaders(cfg.token),
              'Content-Type': 'application/json',
            },
            body: payload,
          });
          ghRes = retryRes;
          if (retryRes.ok || retryRes.status === 204) {
            dispatchUrl = fallbackUrl;
          }
        }
      }

      if (ghRes.ok || ghRes.status === 204) {
        results.push({ projectId, ok: true });
      } else if (ghRes.status === 404) {
        results.push({
          projectId,
          ok: false,
          error:
            cachedInspection?.error ||
            `GitHub dispatch failed (HTTP 404) for "${cfg.owner}/${cfg.repo}" (${cfg.workflowFile}).`,
        });
      } else {
        const text = await ghRes.text().catch(() => '');
        results.push({
          projectId,
          ok: false,
          error: `GitHub dispatch failed (HTTP ${ghRes.status})${text ? `: ${text.slice(0, 420)}` : ''}`,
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
