// Shared cached scan: visitors never trigger their own scan. One scan per SCAN_TTL_SEC (default 10 min) per warm
// instance, and API responses carry s-maxage so Vercel's CDN serves them without invoking the function.
import { runScan } from './scan.js';
import { poolDetail } from './pool.js';
export const TTL_SEC = Number(process.env.SCAN_TTL_SEC || 600);
const TTL = TTL_SEC * 1000;
let cur = null, at = 0, inflight = null, lastErr = null, errAt = 0;
export async function getScan() {
  const now = Date.now();
  if (cur && now - at < TTL) return cur;
  if (!inflight) {
    if (!cur && lastErr && now - errAt < 60000) throw lastErr;
    inflight = runScan().then((r) => { cur = r; at = Date.now(); lastErr = null; }).catch((e) => { lastErr = e; errAt = Date.now(); }).finally(() => { inflight = null; });
  }
  await inflight;
  if (cur) return cur;
  throw lastErr || new Error('scan failed');
}
const details = new Map();
export async function getPool(address) {
  const hit = details.get(address);
  if (hit && Date.now() - hit.t < TTL) return hit.v;
  const scan = await getScan();
  const p = scan.pools.find((x) => x.address === address);
  if (!p) return null;
  const v = await poolDetail(p);
  details.set(address, { t: Date.now(), v });
  if (details.size > 500) details.delete(details.keys().next().value);
  return v;
}
const hits = new Map();
export function limited(req, bucket, max, windowMs = 60000) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'x').split(',')[0].trim();
  const k = bucket + ':' + ip, now = Date.now();
  const arr = (hits.get(k) || []).filter((t) => now - t < windowMs);
  arr.push(now); hits.set(k, arr);
  if (hits.size > 5000) for (const [kk, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(kk);
  return arr.length > max;
}
export function send(res, code, obj, cache = 'no-store') {
  res.statusCode = code;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', cache);
  res.end(JSON.stringify(obj));
}
export const SHARED_CC = 'public, max-age=0, s-maxage=' + TTL_SEC + ', stale-while-revalidate=1800';
