import { getGitHubConfig, sendJson } from '../_github.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }
  const cfg = getGitHubConfig();
  return sendJson(res, 200, {
    configured: cfg.configured,
    missing: cfg.missing,
    owner: cfg.configured ? cfg.owner : undefined,
    repo: cfg.configured ? cfg.repo : undefined,
    branch: cfg.branch,
  });
}
