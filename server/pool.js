// On-demand pool detail for the drawer: trades, hourly OHLCV and liquidity events. Only pools in the current scan.
import { cg } from './cg.js';
import { LIQ_EVENT_DEXES } from './scan.js';
const num = (x) => (x == null || x === '' ? null : Number(x));
export async function poolDetail(p) {
  const base = '/onchain/networks/solana/pools/' + p.address;
  const [tr, oh, le] = await Promise.all([
    cg(base + '/trades').catch(() => null),
    cg(base + '/ohlcv/hour?limit=72&currency=usd&token=base').catch(() => null),
    LIQ_EVENT_DEXES.has(p.dexId) ? cg(base + '/liquidity_events').catch(() => null) : Promise.resolve(null),
  ]);
  const trades = (tr?.data || []).map((t) => t.attributes).map((t) => ({ t: t.block_timestamp, kind: t.kind, usd: num(t.volume_in_usd), tx: t.tx_hash, by: t.tx_from_address }));
  const cut = Date.now() - 3600000;
  const lastHour = trades.filter((t) => Date.parse(t.t) >= cut);
  return {
    address: p.address,
    trades: trades.slice(0, 25),
    tradeStats: { sampled: trades.length, oldest: trades.at(-1)?.t || null, buys: trades.filter((t) => t.kind === 'buy').length, sells: trades.filter((t) => t.kind === 'sell').length,
      buyUsd: trades.filter((t) => t.kind === 'buy').reduce((s, t) => s + (t.usd || 0), 0), sellUsd: trades.filter((t) => t.kind === 'sell').reduce((s, t) => s + (t.usd || 0), 0), lastHour: lastHour.length },
    ohlcv: (oh?.data?.attributes?.ohlcv_list || []).map((c) => ({ t: c[0], o: c[1], h: c[2], l: c[3], c: c[4], v: c[5] })).reverse(),
    liqSupported: LIQ_EVENT_DEXES.has(p.dexId),
    liqEvents: le ? (le.data || []).map((e) => e.attributes).map((e) => ({ t: e.block_timestamp, kind: e.kind, usd: num(e.volume_in_usd), tx: e.tx_hash, by: e.tx_from_address })) : null,
  };
}
