import { hasKey } from '../server/env.js';
export default function handler(req, res) {
  res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify({ ok: true, configured: hasKey(), safeMode: process.env.SAFE_MODE !== '0' }));
}
