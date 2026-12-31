import { getGitHubConfig, ghHeaders, sendJson } from '../_github.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const cfg = getGitHubConfig();
  if (!cfg.configured) {
    return sendJson(res, 503, {
      error: `Missing Vercel environment variables: ${cfg.missing.join(', ')}`,
    });
  }

  const url = new URL(req.url || '/', 'http://localhost');
  const artifactId = (url.searchParams.get('artifactId') || '').trim();
  const safeName = (url.searchParams.get('name') || `cube-canvas-video-${artifactId}`)
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 100);

  if (!/^\d+$/.test(artifactId)) {
    return sendJson(res, 400, { error: 'Invalid artifactId.' });
  }

  const downloadUrl = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/actions/artifacts/${artifactId}/zip`;

  try {
    const ghRes = await fetch(downloadUrl, {
      headers: ghHeaders(cfg.token),
      redirect: 'follow',
    });

    if (!ghRes.ok) {
      return sendJson(res, ghRes.status, { error: `Could not download artifact (HTTP ${ghRes.status}).` });
    }

    const arrayBuf = await ghRes.arrayBuffer();
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${safeName}.zip"`);
    res.setHeader('Content-Length', String(arrayBuf.byteLength));
    res.setHeader('Cache-Control', 'no-store');
    res.end(Buffer.from(arrayBuf));
  } catch (err) {
    return sendJson(res, 502, { error: err?.message || 'Artifact download failed.' });
  }
}
