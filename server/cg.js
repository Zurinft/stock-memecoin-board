// CoinGecko Pro API client. The key goes only into the request header; errors never include it.
import './env.js';
const BASE = 'https://pro-api.coingecko.com/api/v3';
export let calls = 0;
export async function cg(path, { retries = 2 } = {}) {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) { const e = new Error('COINGECKO_API_KEY is not set'); e.noKey = true; throw e; }
  for (let i = 0; ; i++) {
    calls++;
    let r;
    try { r = await fetch(BASE + path, { headers: { 'x-cg-pro-api-key': key, accept: 'application/json' } }); }
    catch (e) { if (i < retries) { await sleep(500 * (i + 1)); continue; } throw new Error('CoinGecko request failed'); }
    if (r.status === 429 && i < retries) { await sleep(1200 * (i + 1)); continue; }
    if (!r.ok) { const e = new Error('CoinGecko HTTP ' + r.status + ' on ' + path.split('?')[0]); e.status = r.status; throw e; }
    return r.json();
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
