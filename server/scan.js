// One shared scan: every Solana pool quoted in a tokenized stock (CoinGecko megafilter, quote_token_preset=rwa_stock).
//  1. newest pools, paged back 24 h (sort=pool_created_at_desc)
//  2. the most-traded stock-quoted pools of the last 24 h (sort=h24_volume_usd_desc)
//  3. RWA markets: the tokenized-market price of each stock
//  4. liquidity_events for the busiest pools on DEXes that support it (PumpSwap, Meteora DAMM v2)
//  5. Solana RPC: mint accounts of the quote stock tokens
import { cg } from './cg.js';
import { maskName, maskSym } from './safe.js';
import { readMints } from './solana.js';

const MF = '/onchain/pools/megafilter?networks=solana&quote_token_preset=rwa_stock&include=base_token,quote_token,dex';
export const LIQ_EVENT_DEXES = new Set(['pumpswap', 'meteora-damm-v2']);
const ISSUER = /(backpack securities|xstock|prestocks|ondo global|tokeni[sz]ed| bstock|\bdinari\b)/i;
const num = (x) => (x == null || x === '' ? null : Number(x));
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const stockTicker = (sym) => String(sym || '').replace(/x$/i, '').toUpperCase();

function parsePage(j) {
  const inc = Object.fromEntries((j.included || []).map((i) => [i.type + ':' + i.id, i.attributes]));
  return (j.data || []).map((p) => {
    const a = p.attributes, rel = p.relationships || {};
    const b = inc['token:' + rel.base_token?.data?.id] || {};
    const q = inc['token:' + rel.quote_token?.data?.id] || {};
    const dexId = rel.dex?.data?.id;
    return {
      address: a.address,
      dexId, dex: inc['dex:' + dexId]?.name || dexId,
      created: a.pool_created_at,
      liq: num(a.reserve_in_usd), fdv: num(a.fdv_usd),
      vol24: num(a.volume_usd?.h24), vol1h: num(a.volume_usd?.h1),
      chg24: num(a.price_change_percentage?.h24), chg1h: num(a.price_change_percentage?.h1),
      tx24: a.transactions?.h24 || null,
      basePriceUsd: num(a.base_token_price_usd), quotePriceUsd: num(a.quote_token_price_usd),
      base: { address: b.address, symbol: b.symbol, name: b.name, image: b.image_url, cgId: b.coingecko_coin_id || null },
      quote: { address: q.address, symbol: q.symbol, name: q.name, image: q.image_url, cgId: q.coingecko_coin_id || null },
    };
  });
}

async function newestPools(sinceMs) {
  const out = []; let page = 1, pages = 0, complete = false;
  const MAX = Number(process.env.MAX_PAGES || 40);
  while (page <= MAX) {
    const batch = await Promise.all([page, page + 1, page + 2, page + 3].filter((p) => p <= MAX)
      .map((p) => cg(MF + '&sort=pool_created_at_desc&page=' + p).then(parsePage).catch(() => [])));
    pages += batch.length;
    let stop = false;
    for (const rows of batch) {
      if (!rows.length) { stop = true; complete = true; continue; }
      out.push(...rows);
      if (rows.some((r) => Date.parse(r.created) < sinceMs)) { stop = true; complete = true; }
    }
    if (stop) break;
    page += 4;
  }
  return { rows: out, pages, complete };
}

export async function runScan() {
  const started = Date.now();
  const since = started - 24 * 3600 * 1000;
  if (!process.env.COINGECKO_API_KEY) { const e = new Error('COINGECKO_API_KEY is not set'); e.noKey = true; throw e; }
  const evQueries = [];
  for (const dex of LIQ_EVENT_DEXES) for (const [sort, pages] of [['h24_volume_usd_desc', [1, 2]], ['pool_created_at_desc', [1]]]) for (const pg of pages) evQueries.push(MF + '&dexes=' + dex + '&sort=' + sort + '&page=' + pg);
  const [fresh, top, rwaStock, rwaEtf, rwaCom, evList] = await Promise.all([
    newestPools(since),
    Promise.all([1, 2, 3].map((p) => cg(MF + '&sort=h24_volume_usd_desc&page=' + p).then(parsePage).catch(() => []))).then((a) => a.flat()),
    cg('/rwas/markets?asset_type=stock&per_page=250').catch(() => []),
    cg('/rwas/markets?asset_type=etf&per_page=250').catch(() => []),
    cg('/rwas/markets?asset_type=commodity&per_page=250').catch(() => []),
    Promise.all(evQueries.map((q) => cg(q).then(parsePage).catch(() => []))).then((a) => a.flat()),
  ]);
  // never publish an empty board as if it were real: if CoinGecko gave us nothing, fail the scan
  if (!fresh.rows.length && !top.length && !evList.length) throw new Error('CoinGecko returned no pool data');
  const map = new Map();
  for (const r of [...evList, ...top, ...fresh.rows]) map.set(r.address, r);
  let pools = [...map.values()];

  // RWA reference: match the quote token's ticker (NVDAx -> nvda) to an RWA market
  const rwaBySym = {};
  for (const x of [...rwaStock, ...rwaEtf, ...rwaCom]) if (!rwaBySym[x.symbol]) rwaBySym[x.symbol] = x;
  const GLD = { gldx: 'gld' };

  for (const p of pools) {
    const t = stockTicker(p.quote.symbol);
    p.stock = t;
    p.baseIsStockToken = ISSUER.test(p.base.name || '');
    const bt = norm(p.base.symbol), st = norm(t);
    p.lookalike = !p.baseIsStockToken && !!st && (bt === st || bt === st + 'x');
    p.ageH = p.created ? (started - Date.parse(p.created)) / 3600000 : null;
    p.new24 = p.created ? Date.parse(p.created) >= since : false;
    p.liqEventsSupported = LIQ_EVENT_DEXES.has(p.dexId);
    p.base.symbol = maskSym(p.base.symbol); p.base.name = maskName(p.base.name);
    const r = rwaBySym[GLD[norm(p.quote.symbol)] || t.toLowerCase()];
    p.rwa = r ? { id: r.id, name: r.name, type: r.asset_type, price: r.tokenized_market_data?.current_price ?? null, chg24: r.tokenized_market_data?.price_change_percentage_24h ?? null, mcap: r.tokenized_market_data?.market_cap ?? null } : null;
  }

  // liquidity events for the busiest supported pools
  // Meteora DAMM v2 pools first (most stock-quoted pools with liquidity events live there), then PumpSwap; busiest first
  const evSorted = pools.filter((p) => p.liqEventsSupported).sort((a, b) => (a.dexId === 'meteora-damm-v2' ? 0 : 1) - (b.dexId === 'meteora-damm-v2' ? 0 : 1) || (b.vol24 || 0) - (a.vol24 || 0));
  const evPools = evSorted.slice(0, Number(process.env.EVENT_POOLS || 45));
  const pulls = [], adds = [];
  await Promise.all(evPools.map(async (p) => {
    try {
      const j = await cg('/onchain/networks/solana/pools/' + p.address + '/liquidity_events');
      const ev = (j.data || []).map((e) => e.attributes).map((e) => ({ t: e.block_timestamp, kind: e.kind, usd: num(e.volume_in_usd), tx: e.tx_hash, by: e.tx_from_address }));
      p.liqEvents = { adds: ev.filter((e) => e.kind === 'add').length, removes: ev.filter((e) => e.kind === 'remove').length, removedUsd: ev.filter((e) => e.kind === 'remove').reduce((s, e) => s + (e.usd || 0), 0) };
      for (const e of ev) (e.kind === 'remove' ? pulls : adds).push({ pool: p.address, base: p.base.symbol, stock: p.quote.symbol, dex: p.dex, ...e });
    } catch { /* skip */ }
  }));
  pulls.sort((a, b) => Date.parse(b.t) - Date.parse(a.t));

  // Solana RPC: the quote stock tokens' mint accounts
  const stockMints = [...new Set(pools.map((p) => p.quote.address).filter(Boolean))];
  let chain = {}, chainErr = null;
  try { chain = await readMints(stockMints); } catch (e) { chainErr = 'Solana RPC unavailable'; }

  // stock summaries
  const stocks = {};
  for (const p of pools) {
    const s = stocks[p.quote.symbol] ||= { symbol: p.quote.symbol, ticker: p.stock, name: p.quote.name, image: p.quote.image, mint: p.quote.address, cgId: p.quote.cgId, rwa: p.rwa, poolsAll: 0, new24: 0, memes24: 0, vol24: 0, priceInPools: null, chain: chain[p.quote.address] || null };
    s.poolsAll++; s.vol24 += p.vol24 || 0;
    if (p.new24) { s.new24++; if (!p.baseIsStockToken) s.memes24++; }
    if (p.quotePriceUsd && (!s.priceInPools || (p.liq || 0) > (s._liq || 0))) { s.priceInPools = p.quotePriceUsd; s._liq = p.liq || 0; }
  }
  for (const s of Object.values(stocks)) delete s._liq;

  const n24 = pools.filter((p) => p.new24);
  const by = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] || 0) + 1), m), {});
  const summary = {
    new24: n24.length,
    new24Complete: fresh.complete,
    memes24: n24.filter((p) => !p.baseIsStockToken).length,
    stockTokens24: n24.filter((p) => p.baseIsStockToken).length,
    lookalikes24: n24.filter((p) => p.lookalike).length,
    thin24: n24.filter((p) => !p.baseIsStockToken && (p.liq ?? 0) < 5000).length,
    vol10k24: n24.filter((p) => !p.baseIsStockToken && (p.vol24 || 0) >= 10000).length,
    byStock24: by(n24, (p) => p.quote.symbol),
    byDex24: by(n24, (p) => p.dex),
    poolsOnBoard: pools.length,
    pullsSeen: pulls.length,
    addsSeen: adds.length,
    poolsWithPulls: new Set(pulls.map((e) => e.pool)).size,
    pullsUsd: pulls.reduce((s, e) => s + (e.usd || 0), 0),
    eventPoolsChecked: evPools.length,
  };
  pools.sort((a, b) => (b.vol24 || 0) - (a.vol24 || 0));
  return {
    generatedAt: new Date().toISOString(), windowStart: new Date(since).toISOString(), tookMs: Date.now() - started,
    megafilterPages: fresh.pages + 3, summary, stocks: Object.values(stocks).sort((a, b) => b.new24 - a.new24 || b.vol24 - a.vol24),
    pools, pulls: pulls.slice(0, 60), chainErr, safeMode: process.env.SAFE_MODE !== '0',
  };
}
