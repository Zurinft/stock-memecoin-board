import { getPool, limited, send, SHARED_CC } from '../../server/cache.js';
export default async function handler(req, res) {
  if (limited(req, 'pool', 20)) return send(res, 429, { error: 'Too many requests, slow down' });
  const address = String(req.query?.address || new URL(req.url, 'http://x').pathname.split('/').pop() || '');
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) return send(res, 400, { error: 'Bad pool address' });
  try {
    const v = await getPool(address);
    if (!v) return send(res, 404, { error: 'Pool is not on the current board' }, 'public, max-age=0, s-maxage=60');
    send(res, 200, { ok: true, data: v }, SHARED_CC);
  } catch { send(res, 503, { error: 'Pool detail temporarily unavailable' }, 'public, max-age=0, s-maxage=30'); }
}
