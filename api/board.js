import { getScan, limited, send, SHARED_CC } from '../server/cache.js';
export default async function handler(req, res) {
  if (limited(req, 'board', 60)) return send(res, 429, { error: 'Too many requests, slow down' });
  try { send(res, 200, { ok: true, data: await getScan() }, SHARED_CC); }
  catch (e) { send(res, 503, { ok: false, error: e.noKey ? 'Data source not configured yet (API key missing on the server)' : 'The scan is temporarily unavailable, try again in a minute' }, 'public, max-age=0, s-maxage=30'); }
}
