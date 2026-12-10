// Stock-Paired Memecoin Board front end. Plain JS, no build step. All numbers come from /api/board and /api/pool/:address.
(() => {
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const usd = (n, d) => n == null || isNaN(n) ? '–' : n >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? '$' + (n / 1e3).toFixed(1) + 'k' : n >= 1000 ? '$' + (n / 1e3).toFixed(2) + 'k' : n >= 1 ? '$' + n.toFixed(d ?? 0) : n > 0 ? '$' + n.toPrecision(2) : '$0';
const px = (n) => n == null ? '–' : n >= 100 ? '$' + n.toFixed(2) : n >= 1 ? '$' + n.toFixed(3) : '$' + n.toPrecision(3);
const pct = (n) => n == null || isNaN(n) ? '–' : '<span class="' + (n >= 0 ? 'up' : 'dn') + '">' + (n >= 0 ? '+' : '') + n.toFixed(1) + '%</span>';
const age = (h) => h == null ? '–' : h < 1 ? Math.max(1, Math.round(h * 60)) + 'm' : h < 48 ? Math.round(h) + 'h' : Math.round(h / 24) + 'd';
const ago = (t) => { const m = (Date.now() - Date.parse(t)) / 60000; return m < 1 ? 'just now' : m < 60 ? Math.round(m) + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' d ago'; };
const short = (a) => a ? a.slice(0, 4) + '…' + a.slice(-4) : '';
const ph = (s) => '<div class="ph">' + esc(String(s || '?').slice(0, 2).toUpperCase()) + '</div>';
const img = (u, s, cls) => u && !/missing/.test(u) ? '<img src="' + esc(u) + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-ph="' + esc(String(s || '?').slice(0, 2).toUpperCase()) + '"' + (cls ? ' class="' + cls + '"' : '') + '>' : ph(s);
// broken token images fall back to a 2-letter placeholder
document.addEventListener('error', (e) => { const t = e.target; if (t && t.tagName === 'IMG' && t.dataset.ph != null) { const d = document.createElement('div'); d.className = 'ph'; d.textContent = t.dataset.ph; t.replaceWith(d); } }, true);

let D = null, view = [], shown = 50, sortK = 'vol24', sortDir = -1;

// US regular session (Mon-Fri 9:30-16:00 New York). Holidays are not modelled.
function market() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const mins = (+p.hour % 24) * 60 + +p.minute, wd = !['Sat', 'Sun'].includes(p.weekday);
  const open = wd && mins >= 570 && mins < 960;
  const el = $('#mkt'); el.className = 'pill ' + (open ? 'on' : 'off');
  el.querySelector('span').textContent = open ? 'US market open' : 'US market closed: stock tokens still trade';
  el.title = 'Regular session hours Mon-Fri 9:30-16:00 New York time; holidays not included';
}

async function load() {
  market();
  try {
    const r = await fetch('/api/board');
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'Data unavailable');
    D = j.data; render();
  } catch (e) {
    $('#upd').className = 'pill err'; $('#upd span').textContent = 'Data unavailable';
    $('#rows').innerHTML = '<tr><td colspan="9"><p class="err">' + esc(e.message) + '</p></td></tr>';
  }
}

function render() {
  const s = D.summary;
  $('#upd').className = 'pill on'; $('#upd span').textContent = 'Updated ' + ago(D.generatedAt);
  $('#upd').title = 'Scan at ' + new Date(D.generatedAt).toLocaleString() + ' · refreshes about every 10 minutes';
  $('#k-new').textContent = (s.new24Complete ? '' : '≥') + s.new24.toLocaleString();
  $('#k-memes').innerHTML = s.memes24.toLocaleString() + ' <span class="muted" style="font-size:20px">' + (s.new24 ? Math.round(100 * s.memes24 / s.new24) : 0) + '%</span>';
  $('#k-thin').textContent = s.thin24.toLocaleString();
  $('#k-look').textContent = s.lookalikes24.toLocaleString();
  $('#k-pulls').textContent = s.pullsSeen.toLocaleString();
  $('#k-pulls-l').innerHTML = 'liquidity removals seen<br><span class="muted">' + usd(s.pullsUsd) + ' across ' + s.poolsWithPulls + ' pools · ' + s.eventPoolsChecked + ' pools checked</span>';

  const stockBy = Object.entries(s.byStock24).sort((a, b) => b[1] - a[1]);
  const maxS = stockBy[0]?.[1] || 1;
  const stockMeta = Object.fromEntries(D.stocks.map((x) => [x.symbol, x]));
  $('#byStock').innerHTML = stockBy.slice(0, 12).map(([k, v]) => '<div class="bar" data-stock="' + esc(k) + '"><div class="nm">' + img(stockMeta[k]?.image, k) + esc(k) + '</div><div class="tr"><b style="width:' + (100 * v / maxS) + '%"></b></div><div class="n">' + v + '</div></div>').join('');
  const dexBy = Object.entries(s.byDex24).sort((a, b) => b[1] - a[1]); const maxD = dexBy[0]?.[1] || 1;
  $('#byDex').classList.add('dex');
  $('#byDex').innerHTML = dexBy.slice(0, 6).map(([k, v]) => '<div class="bar"><div class="nm">' + esc(k) + '</div><div class="tr"><b style="width:' + (100 * v / maxD) + '%"></b></div><div class="n">' + v + '</div></div>').join('');
  $('#pulls').innerHTML = D.pulls.length ? D.pulls.slice(0, 30).map((e) => '<div class="ev" data-pool="' + esc(e.pool) + '"><i class="dot"></i><div class="m"><b>' + esc(e.base) + '</b> / ' + esc(e.stock) + ' · ' + esc(e.dex) + '<small>' + new Date(e.t).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' · ' + ago(e.t) + ' · by ' + short(e.by) + '</small></div><div class="u">−' + usd(e.usd, 2) + '</div></div>').join('') : '<p class="muted">No liquidity removals in the pools checked this scan.</p>';

  $('#stocks').innerHTML = D.stocks.filter((x) => x.new24 || x.poolsAll > 2).slice(0, 12).map((x) => {
    const c = x.chain;
    return '<div class="sk" data-stock="' + esc(x.symbol) + '"><div class="h">' + img(x.image, x.ticker) + '<div><b>' + esc(x.symbol) + '</b><span>' + esc(x.name) + '</span></div></div>' +
      '<div class="row"><span>Tokenized market</span><b>' + (x.rwa ? px(x.rwa.price) + ' ' + pct(x.rwa.chg24) : '–') + '</b></div>' +
      '<div class="row"><span>In these pools</span><b>' + px(x.priceInPools) + '</b></div>' +
      '<div class="row"><span>New pools 24h</span><b>' + x.new24 + '</b></div>' +
      '<div class="row"><span>Onchain supply</span><b>' + (c ? Math.round(c.supply).toLocaleString() : '–') + '</b></div>' +
      '<div class="chips">' + (c ? '<span class="chip">' + c.program + '</span>' + (c.freezeAuthority ? '<span class="chip w">issuer can freeze</span>' : '') + (c.extensions.includes('permanentDelegate') ? '<span class="chip w">permanent delegate</span>' : '') + (c.extensions.includes('pausableConfig') ? '<span class="chip w">pausable</span>' : '') : '') + '</div></div>';
  }).join('');

  const sel = $('#fStock'); const cur = sel.value;
  sel.innerHTML = '<option value="">All stocks</option>' + D.stocks.map((x) => '<option value="' + esc(x.symbol) + '">' + esc(x.symbol) + ' (' + x.poolsAll + ')</option>').join('');
  sel.value = cur;
  applyFilters();
}

function flags(p) {
  let f = '';
  if (p.baseIsStockToken) f += '<span class="chip c">stock token</span>';
  if (p.lookalike) f += '<span class="chip b">ticker lookalike</span>';
  if (p.liqEvents?.removes) f += '<span class="chip b">liquidity pulled ×' + p.liqEvents.removes + '</span>';
  if (!p.baseIsStockToken && p.liq != null && p.liq < 100) f += '<span class="chip b">liquidity &lt; $100</span>';
  else if (!p.baseIsStockToken && p.liq != null && p.liq < 5000) f += '<span class="chip w">thin &lt; $5k</span>';
  if (p.ageH != null && p.ageH < 1) f += '<span class="chip g">new</span>';
  return f;
}

function applyFilters() {
  if (!D) return;
  const q = $('#q').value.trim().toLowerCase(), st = $('#fStock').value, liq = +$('#fLiq').value, ag = +$('#fAge').value;
  const meme = $('#fMeme').checked, look = $('#fLook').checked, pull = $('#fPull').checked;
  view = D.pools.filter((p) => (!st || p.quote.symbol === st) && (!liq || (p.liq || 0) >= liq) && (!ag || (p.ageH ?? 1e9) < ag) && (!meme || !p.baseIsStockToken) && (!look || p.lookalike) && (!pull || p.liqEvents?.removes) &&
    (!q || [p.base.symbol, p.base.name, p.quote.symbol, p.quote.name, p.base.address, p.address].some((x) => String(x || '').toLowerCase().includes(q))));
  const key = { sym: (p) => (p.base.symbol || '').toLowerCase(), stock: (p) => p.quote.symbol, dex: (p) => p.dex, age: (p) => p.ageH ?? 1e9, liq: (p) => p.liq ?? -1, vol24: (p) => p.vol24 ?? -1, tx: (p) => (p.tx24?.buys || 0) + (p.tx24?.sells || 0), chg24: (p) => p.chg24 ?? -1e9 }[sortK];
  view.sort((a, b) => { const x = key(a), y = key(b); return (x > y ? 1 : x < y ? -1 : 0) * sortDir; });
  document.querySelectorAll('.bar[data-stock],.sk').forEach((el) => el.classList.toggle('sel', !!st && el.dataset.stock === st));
  $('#boardCount').textContent = view.length.toLocaleString() + ' of ' + D.pools.length.toLocaleString() + ' stock-quoted pools · sorted by ' + document.querySelector('th[data-k="' + sortK + '"]').textContent;
  drawRows();
}

function drawRows() {
  const rows = view.slice(0, shown);
  $('#rows').innerHTML = rows.length ? rows.map((p, i) => '<tr class="row" data-i="' + i + '">' +
    '<td><div class="tok">' + img(p.base.image, p.base.symbol) + '<div><b>' + esc(p.base.symbol) + '</b><span>' + esc(p.base.name) + '</span></div></div></td>' +
    '<td><span class="stk">' + img(p.quote.image, p.stock) + esc(p.quote.symbol) + '</span></td>' +
    '<td>' + esc(p.dex) + '</td><td class="r">' + age(p.ageH) + '</td><td class="r">' + usd(p.liq) + '</td><td class="r">' + usd(p.vol24) + '</td>' +
    '<td class="r">' + (p.tx24 ? '<span class="up">' + p.tx24.buys + '</span> / <span class="dn">' + p.tx24.sells + '</span>' : '–') + '</td><td class="r">' + pct(p.chg24) + '</td><td>' + flags(p) + '</td></tr>').join('')
    : '<tr><td colspan="9" class="empty">No pools match these filters.</td></tr>';
  $('#moreBtn').hidden = view.length <= shown;
}

function spark(c) {
  if (!c.length) return '<p class="note">No hourly candles returned for this pool.</p>';
  const W = 600, H = 170, P = 8, cl = c.map((x) => x.c), hi = Math.max(...c.map((x) => x.h)), lo = Math.min(...c.map((x) => x.l));
  const X = (i) => P + (i * (W - 2 * P)) / Math.max(1, c.length - 1), Y = (v) => H - P - ((v - lo) / ((hi - lo) || 1)) * (H - 2 * P);
  const vmax = Math.max(...c.map((x) => x.v)) || 1;
  const vol = c.map((x, i) => '<rect x="' + (X(i) - 2) + '" y="' + (H - P - (x.v / vmax) * 40) + '" width="4" height="' + (x.v / vmax) * 40 + '" fill="#818cf8" opacity=".35"/>').join('');
  const d = cl.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ');
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none"><defs><linearGradient id="gf" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5eead4" stop-opacity=".35"/><stop offset="1" stop-color="#5eead4" stop-opacity="0"/></linearGradient></defs>' + vol +
    '<path d="' + d + ' L' + X(c.length - 1) + ' ' + (H - P) + ' L' + X(0) + ' ' + (H - P) + ' Z" fill="url(#gf)"/><path d="' + d + '" fill="none" stroke="#5eead4" stroke-width="2.2"/></svg>';
}

async function openPool(p) {
  $('#shade').classList.add('on'); $('#drawer').classList.add('on'); $('#drawer').setAttribute('aria-hidden', 'false');
  const st = D.stocks.find((x) => x.symbol === p.quote.symbol) || {};
  const c = st.chain;
  $('#dbody').innerHTML = '<div class="dh">' + img(p.base.image, p.base.symbol) + '<div><h3>' + esc(p.base.symbol) + '</h3><div class="s">' + esc(p.base.name) + '</div></div></div>' +
    '<div class="pair">Priced in <span class="stk">' + img(p.quote.image, p.stock) + esc(p.quote.symbol) + '</span> on ' + esc(p.dex) + ' · created ' + (p.created ? new Date(p.created).toLocaleString() : '–') + '</div>' +
    '<div class="chips">' + flags(p) + '</div>' +
    '<div class="dgrid"><div><small>Liquidity</small><b>' + usd(p.liq) + '</b></div><div><small>Volume 24h</small><b>' + usd(p.vol24) + '</b></div><div><small>FDV</small><b>' + usd(p.fdv) + '</b></div>' +
    '<div><small>Buys / sells 24h</small><b>' + (p.tx24 ? p.tx24.buys + ' / ' + p.tx24.sells : '–') + '</b></div><div><small>Traders 24h</small><b>' + (p.tx24?.unique_traders ?? '–') + '</b></div><div><small>Change 1h / 24h</small><b>' + pct(p.chg1h) + ' ' + pct(p.chg24) + '</b></div></div>' +
    '<div class="sec"><h4>The other side of this pool: ' + esc(p.quote.symbol) + '</h4><div class="side">' +
    '<div class="row"><span>Tokenized-market price (CoinGecko RWA' + (p.rwa ? ', ' + esc(p.rwa.name) : '') + ')</span><b>' + (p.rwa ? px(p.rwa.price) + ' ' + pct(p.rwa.chg24) : '–') + '</b></div>' +
    '<div class="row"><span>' + esc(p.quote.symbol) + ' price in this pool</span><b>' + px(p.quotePriceUsd) + '</b></div>' +
    '<div class="row"><span>Mint program (Solana RPC)</span><b>' + (c ? c.program : '–') + '</b></div>' +
    '<div class="row"><span>Onchain supply</span><b>' + (c ? Math.round(c.supply).toLocaleString() : '–') + '</b></div>' +
    '<div class="row"><span>Issuer freeze authority</span><b>' + (c ? (c.freezeAuthority ? 'yes' : 'no') : '–') + '</b></div>' +
    '<p class="note">If you buy this token, you pay with ' + esc(p.quote.symbol) + ', and you sell back into ' + esc(p.quote.symbol) + '. The pool holds both.</p></div></div>' +
    '<div class="sec"><h4>Price, hourly (USD, last 72h)</h4><div class="chart" id="dchart"><div class="skel" style="height:150px"></div></div></div>' +
    '<div class="sec"><h4>Liquidity timeline</h4><div id="dliq"><div class="skel"></div></div></div>' +
    '<div class="sec"><h4>Recent trades</h4><div id="dtr"><div class="skel"></div></div></div>' +
    '<div class="links"><a target="_blank" rel="noopener" href="https://www.geckoterminal.com/solana/pools/' + esc(p.address) + '">GeckoTerminal</a><a target="_blank" rel="noopener" href="https://solscan.io/account/' + esc(p.address) + '">Pool on Solscan</a><a target="_blank" rel="noopener" href="https://solscan.io/token/' + esc(p.base.address) + '">Token on Solscan</a>' + (p.quote.cgId ? '<a target="_blank" rel="noopener" href="https://www.coingecko.com/en/coins/' + esc(p.quote.cgId) + '">' + esc(p.quote.symbol) + ' on CoinGecko</a>' : '') + '</div>' +
    '<p class="note mono">pool ' + esc(p.address) + '<br>token ' + esc(p.base.address) + '</p>';
  try {
    const r = await fetch('/api/pool/' + encodeURIComponent(p.address)); const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'unavailable');
    const d = j.data;
    $('#dchart').innerHTML = spark(d.ohlcv);
    if (!d.liqSupported) $('#dliq').innerHTML = '<p class="note">Liquidity events are available for PumpSwap and Meteora DAMM v2 pools. This pool is on ' + esc(p.dex) + '.</p>';
    else if (!d.liqEvents?.length) $('#dliq').innerHTML = '<p class="note">No liquidity adds or removals recorded for this pool.</p>';
    else $('#dliq').innerHTML = '<div class="timeline" style="max-height:none">' + d.liqEvents.slice(0, 20).map((e) => '<div class="ev ' + (e.kind === 'add' ? 'add' : '') + '"><i class="dot"></i><div class="m"><b>' + (e.kind === 'add' ? 'Liquidity added' : 'Liquidity removed') + '</b><small>' + new Date(e.t).toLocaleString() + ' · by ' + short(e.by) + ' · <a target="_blank" rel="noopener" href="https://solscan.io/tx/' + esc(e.tx) + '">tx</a></small></div><div class="u">' + (e.kind === 'add' ? '+' : '−') + usd(e.usd, 2) + '</div></div>').join('') + '</div>';
    const ts = d.tradeStats;
    $('#dtr').innerHTML = d.trades.length ? '<p class="note" style="margin:0 0 8px">Last ' + ts.sampled + ' trades: <span class="up">' + ts.buys + ' buys (' + usd(ts.buyUsd) + ')</span> · <span class="dn">' + ts.sells + ' sells (' + usd(ts.sellUsd) + ')</span>' + (ts.oldest ? ' · since ' + ago(ts.oldest) : '') + '</p><table class="tt">' +
      d.trades.slice(0, 12).map((t) => '<tr><td class="k ' + t.kind + '">' + t.kind + '</td><td class="r">' + usd(t.usd, 2) + '</td><td>' + ago(t.t) + '</td><td class="mono">' + short(t.by) + '</td><td><a target="_blank" rel="noopener" href="https://solscan.io/tx/' + esc(t.tx) + '">tx</a></td></tr>').join('') + '</table>' : '<p class="note">No recent trades returned.</p>';
  } catch (e) {
    ['#dchart', '#dliq', '#dtr'].forEach((s) => ($(s).innerHTML = '<p class="note">Detail unavailable right now (' + esc(e.message) + ').</p>'));
  }
}
function closeDrawer() { $('#shade').classList.remove('on'); $('#drawer').classList.remove('on'); $('#drawer').setAttribute('aria-hidden', 'true'); }

document.addEventListener('click', (e) => {
  const row = e.target.closest('tr.row'); if (row) return openPool(view[+row.dataset.i]);
  const ev = e.target.closest('.ev[data-pool]'); if (ev && D) { const p = D.pools.find((x) => x.address === ev.dataset.pool); if (p) return openPool(p); }
  const b = e.target.closest('[data-stock]'); if (b) { const s = $('#fStock'); s.value = s.value === b.dataset.stock ? '' : b.dataset.stock; shown = 50; applyFilters(); document.querySelector('.board').scrollIntoView({ behavior: 'smooth' }); return; }
  const th = e.target.closest('th[data-k]'); if (th) { const k = th.dataset.k; sortDir = sortK === k ? -sortDir : (['sym', 'stock', 'dex', 'age'].includes(k) ? 1 : -1); sortK = k; document.querySelectorAll('th').forEach((x) => x.classList.toggle('sorted', x === th)); applyFilters(); }
});
$('#shade').onclick = closeDrawer; $('#dclose').onclick = closeDrawer;
document.addEventListener('keydown', (e) => e.key === 'Escape' && closeDrawer());
['#q', '#fStock', '#fLiq', '#fAge', '#fMeme', '#fLook', '#fPull'].forEach((s) => $(s).addEventListener('input', () => { shown = 50; applyFilters(); }));
$('#moreBtn').onclick = () => { shown += 50; drawRows(); };
setInterval(market, 60000);
setInterval(() => D && ($('#upd span').textContent = 'Updated ' + ago(D.generatedAt)), 30000);
load();
})();
