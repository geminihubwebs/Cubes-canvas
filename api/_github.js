/**
 * Shared server-side helper for Vercel Serverless Functions talking to GitHub Actions.
 * All credentials stay strictly in Vercel Environment Variables (never exposed to browser code).
 */

function stripQuotes(value) {
  return String(value || '')
    .trim()
    .replace(/^['"]+|['"]+$/g, '')
    .trim();
}

function normalizeOwnerAndRepo(rawOwner, rawRepo) {
  let owner = stripQuotes(rawOwner);
  let repo = stripQuotes(rawRepo);

  const parseSlug = (input) => {
    const cleaned = input
      .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
      .replace(/^git@github\.com:/i, '')
      .replace(/\.git\/?$/i, '')
      .replace(/^\/+|\/+$/g, '');
    const parts = cleaned.split('/').filter(Boolean);
    return parts;
  };

  if (repo && (/github\.com/i.test(repo) || repo.includes('/'))) {
    const parts = parseSlug(repo);
    if (parts.length >= 2) {
      if (!owner || /github\.com/i.test(owner) || owner.includes('/')) {
        owner = parts[0];
      }
      repo = parts[1];
    } else if (parts.length === 1) {
      repo = parts[0];
    }
  } else {
    repo = repo.replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  }

  if (owner && (/github\.com/i.test(owner) || owner.includes('/'))) {
    const parts = parseSlug(owner);
    if (parts.length >= 1) owner = parts[0];
    if (!repo && parts.length >= 2) repo = parts[1];
  }
  owner = owner.replace(/^@/, '').replace(/^\/+|\/+$/g, '');

  return { owner, repo };
}

export function getGitHubConfig() {
  const token = stripQuotes(process.env.GITHUB_TOKEN);
  const { owner, repo } = normalizeOwnerAndRepo(process.env.GITHUB_OWNER, process.env.GITHUB_REPO);
  const branch =
    stripQuotes(process.env.GITHUB_BRANCH).replace(/^refs\/heads\//, '') || 'main';
  const workflowFile =
    stripQuotes(process.env.GITHUB_WORKFLOW_FILE).replace(/^\.?github\/workflows\//, '') ||
    'export-video.yml';

  const missing = [];
  if (!token) missing.push('GITHUB_TOKEN');
  if (!owner) missing.push('GITHUB_OWNER');
  if (!repo) missing.push('GITHUB_REPO');

  return {
    configured: missing.length === 0,
    missing,
    token,
    owner,
    repo,
    branch,
    workflowFile,
  };
}

export function ghHeaders(token, accept = 'application/vnd.github+json') {
  return {
    Authorization: `Bearer ${token}`,
    Accept: accept,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'cube-canvas-vercel-proxy',
  };
}

export function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

export function parseJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return Promise.resolve(req.body);
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error('Request payload too large.'));
      }
    });
    req.on('end', () => {
      if (!raw) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body.'));
      }
    });
    req.on('error', reject);
  });
}
