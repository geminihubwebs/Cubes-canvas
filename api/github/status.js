import { getGitHubConfig, ghHeaders, sendJson } from '../_github.js';

function parseLiveCheckProgress(summaryText) {
  if (!summaryText) return null;
  const match = String(summaryText).match(/CC_PROGRESS\s+(\{[^\n]+\})/);
  if (!match) return null;
  try {
    const data = JSON.parse(match[1]);
    const pct = typeof data.pct === 'number' ? Math.max(0, Math.min(100, Math.round(data.pct))) : null;
    const frame = typeof data.frame === 'number' ? data.frame : null;
    const total = typeof data.total === 'number' ? data.total : null;
    return {
      liveStage: typeof data.stage === 'string' ? data.stage : null,
      renderPct: pct,
      frameText: frame !== null && total !== null && total > 0 ? `Frame ${frame} / ${total}` : null,
    };
  } catch {
    return null;
  }
}

async function fetchLiveProgressFromCheckRun(base, headSha, checkName, token) {
  if (!headSha || !checkName) return null;
  const url = `${base}/commits/${encodeURIComponent(headSha)}/check-runs?check_name=${encodeURIComponent(checkName)}&filter=latest`;
  try {
    let res = await fetch(url, { headers: ghHeaders(token) });
    // If a fine-grained token lacks Checks:read on a public repo, retry unauthenticated
    if (res.status === 403) {
      res = await fetch(url, {
        headers: {
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'cube-canvas-vercel-proxy',
        },
      });
    }
    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    const runs = Array.isArray(data?.check_runs) ? data.check_runs : [];
    const latest = runs[0];
    if (!latest?.output?.summary) return null;
    return parseLiveCheckProgress(latest.output.summary);
  } catch {
    return null;
  }
}

function parseProgressFromLog(logText) {
  if (!logText) {
    return { liveStage: null, renderPct: null, frameText: null, youtubeVideoId: null, youtubePublishAt: null };
  }

  // Latest frame line: "[export] Frame 180/620 (29%) · ..."
  let renderPct = null;
  let frameText = null;
  const frameMatches = [...logText.matchAll(/\[export\] Frame (\d+)\/(\d+)(?: \((\d+)%\))?/g)];
  if (frameMatches.length > 0) {
    const last = frameMatches[frameMatches.length - 1];
    const cur = Number(last[1]);
    const total = Number(last[2]);
    const pct = last[3] ? Number(last[3]) : total > 0 ? Math.round((cur / total) * 100) : 0;
    renderPct = Math.max(0, Math.min(100, pct));
    frameText = `Frame ${cur} / ${total}`;
  } else if (logText.includes('[export] Done!')) {
    renderPct = 100;
  }

  // YouTube completion marker: "[youtube] PUBLISHED_OK videoId=... publishAt=..."
  let youtubeVideoId = null;
  let youtubePublishAt = null;
  const ytMatch = logText.match(/\[youtube\] PUBLISHED_OK videoId=([a-zA-Z0-9_-]+)\s+publishAt=([^\s]+)/);
  if (ytMatch) {
    youtubeVideoId = ytMatch[1];
    youtubePublishAt = ytMatch[2];
  }

  return { liveStage: null, renderPct, frameText, youtubeVideoId, youtubePublishAt };
}

function computeStatusFromSteps(run, steps, parsed) {
  const stepByName = (needle) =>
    steps.find((s) => String(s.name || '').toLowerCase().includes(needle.toLowerCase()));

  const renderStep = stepByName('Render deterministic MP4');
  const artifactStep = stepByName('Upload MP4 artifact');
  const publishStep = stepByName('Publish to YouTube');

  if (run.conclusion === 'failure' || run.conclusion === 'cancelled' || run.conclusion === 'timed_out') {
    const failedStep = steps.find((s) => s.conclusion === 'failure');
    return {
      stage: 'failed',
      progress: parsed.renderPct ?? 0,
      label: failedStep ? `Failed at ${failedStep.name}` : `Workflow ${run.conclusion}`,
    };
  }

  if (run.status === 'completed' && run.conclusion === 'success') {
    const published = publishStep?.conclusion === 'success' || Boolean(parsed.youtubeVideoId);
    return {
      stage: 'finished',
      progress: 100,
      label: published ? 'Job Finished · Scheduled on YouTube' : 'Job Finished · MP4 Ready',
    };
  }

  if (publishStep?.status === 'in_progress') {
    return {
      stage: 'publishing',
      progress: 100,
      label: 'Publishing & Scheduling on YouTube…',
    };
  }

  if (artifactStep?.status === 'in_progress') {
    return {
      stage: 'uploading-artifact',
      progress: 100,
      label: 'Packaging MP4 artifact…',
    };
  }

  if (renderStep?.status === 'in_progress') {
    if (parsed.liveStage === 'sfx') {
      return {
        stage: 'rendering',
        progress: 100,
        label: 'Rendering SFX audio track…',
      };
    }
    if (parsed.liveStage === 'encoding') {
      return {
        stage: 'rendering',
        progress: 100,
        label: 'Encoding MP4 with FFmpeg…',
      };
    }
    return {
      stage: 'rendering',
      progress: parsed.renderPct ?? 0,
      label: parsed.frameText ? `Rendering · ${parsed.frameText}` : 'Starting frame render…',
    };
  }

  if (renderStep?.conclusion === 'success') {
    return {
      stage: 'publishing',
      progress: 100,
      label: 'Finalizing export…',
    };
  }

  if (run.status === 'in_progress') {
    const active = steps.find((s) => s.status === 'in_progress');
    return {
      stage: 'preparing',
      progress: 0,
      label: active ? `${active.name}…` : 'Preparing cloud runner…',
    };
  }

  return {
    stage: 'queued',
    progress: 0,
    label: 'Queued on GitHub Actions…',
  };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const cfg = getGitHubConfig();
  if (!cfg.configured) {
    return sendJson(res, 503, {
      error: `Missing Vercel environment variables: ${cfg.missing.join(', ')}`,
      missing: cfg.missing,
    });
  }

  const url = new URL(req.url || '/', 'http://localhost');
  const batchId = (url.searchParams.get('batchId') || '').trim();
  const projectIdsRaw = (url.searchParams.get('projectIds') || '').trim();
  const projectIds = projectIdsRaw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);

  if (!batchId || projectIds.length === 0) {
    return sendJson(res, 400, { error: 'Missing batchId or projectIds.' });
  }

  const base = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`;

  try {
    const runsRes = await fetch(
      `${base}/actions/workflows/${encodeURIComponent(cfg.workflowFile)}/runs?per_page=30&branch=${encodeURIComponent(cfg.branch)}`,
      { headers: ghHeaders(cfg.token) }
    );
    if (!runsRes.ok) {
      const errText = await runsRes.text().catch(() => '');
      return sendJson(res, 502, { error: `GitHub runs fetch failed (HTTP ${runsRes.status}): ${errText.slice(0, 180)}` });
    }
    const runsData = await runsRes.json();
    const allRuns = Array.isArray(runsData?.workflow_runs) ? runsData.workflow_runs : [];

    const items = await Promise.all(
      projectIds.map(async (projectId) => {
        const expectedTitle = `CubeCanvas | ${projectId} | ${batchId}`;
        const run = allRuns.find((r) => String(r.display_title || r.name || '') === expectedTitle);

        if (!run) {
          return {
            projectId,
            found: false,
            stage: 'queued',
            progress: 0,
            label: 'Waiting for GitHub runner…',
            frameText: null,
            artifactId: null,
            artifactName: null,
            youtubeVideoId: null,
            youtubePublishAt: null,
            runUrl: null,
          };
        }

        // Fetch jobs + steps
        let steps = [];
        let jobId = null;
        try {
          const jobsRes = await fetch(`${base}/actions/runs/${run.id}/jobs`, {
            headers: ghHeaders(cfg.token),
          });
          if (jobsRes.ok) {
            const jobsData = await jobsRes.json();
            const firstJob = Array.isArray(jobsData?.jobs) ? jobsData.jobs[0] : null;
            if (firstJob) {
              jobId = firstJob.id;
              steps = Array.isArray(firstJob.steps) ? firstJob.steps : [];
            }
          }
        } catch {
          // Non-fatal
        }

        // Live progress: read Check Run while job is running (GitHub REST /logs returns 404 until completion)
        let parsed = {
          liveStage: null,
          renderPct: null,
          frameText: null,
          youtubeVideoId: null,
          youtubePublishAt: null,
        };
        const isRendering = steps.some(
          (s) => s.name?.includes('Render deterministic MP4') && s.status === 'in_progress'
        );

        if (isRendering) {
          const checkName = `CubeCanvas Progress | ${projectId} | ${batchId}`;
          const live = await fetchLiveProgressFromCheckRun(base, run.head_sha, checkName, cfg.token);
          if (live) {
            parsed = { ...parsed, ...live };
          }
        }

        // Once the run completes, GitHub's REST logs endpoint becomes available for exact YouTube video ID & frame total
        if (jobId && run.status === 'completed') {
          try {
            const logRes = await fetch(`${base}/actions/jobs/${jobId}/logs`, {
              headers: ghHeaders(cfg.token),
              redirect: 'follow',
            });
            if (logRes.ok) {
              const rawLog = await logRes.text();
              const tail = rawLog.length > 160000 ? rawLog.slice(-160000) : rawLog;
              parsed = parseProgressFromLog(tail);
            }
          } catch {
            // Non-fatal
          }
        }

        // Fetch artifact ID when completed/success
        let artifactId = null;
        let artifactName = null;
        const artifactReady = steps.some(
          (s) => s.name?.includes('Upload MP4 artifact') && s.conclusion === 'success'
        );
        if (artifactReady || (run.status === 'completed' && run.conclusion === 'success')) {
          try {
            const artRes = await fetch(`${base}/actions/runs/${run.id}/artifacts`, {
              headers: ghHeaders(cfg.token),
            });
            if (artRes.ok) {
              const artData = await artRes.json();
              const art = Array.isArray(artData?.artifacts) ? artData.artifacts[0] : null;
              if (art && !art.expired) {
                artifactId = art.id;
                artifactName = art.name;
              }
            }
          } catch {
            // Non-fatal
          }
        }

        const statusInfo = computeStatusFromSteps(run, steps, parsed);
        return {
          projectId,
          found: true,
          runId: run.id,
          runUrl: run.html_url || null,
          stage: statusInfo.stage,
          progress: statusInfo.progress,
          label: statusInfo.label,
          frameText: parsed.frameText,
          artifactId,
          artifactName,
          youtubeVideoId: parsed.youtubeVideoId,
          youtubePublishAt: parsed.youtubePublishAt,
          conclusion: run.conclusion || null,
        };
      })
    );

    return sendJson(res, 200, { ok: true, batchId, items });
  } catch (err) {
    return sendJson(res, 502, { error: err?.message || 'Failed to poll GitHub status.' });
  }
}
