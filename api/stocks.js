// GET /api/stocks?s=NVDA,SCHB → today's price and previous close for each symbol (Yahoo Finance).
// GET /api/stocks?s=NVDA,SCHB&h=1y → daily closes for each symbol over 5d (one week), 1mo, 3mo, 6mo, ytd, 1y or 5y (weekly for 5y): { hist: { SYM: [[unix seconds, close], …] } }
// The symbols come from the app (saved on each computer), not from this code.
'use strict';

async function quote(sym) {
  const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(sym) + '?range=1d&interval=1d', { headers: { 'User-Agent': 'Mozilla/5.0 (Tally)' } });
  if (!r.ok) throw new Error('source ' + r.status);
  const m = (((await r.json()).chart || {}).result || [])[0];
  const meta = m && m.meta; if (!meta || typeof meta.regularMarketPrice !== 'number') throw new Error('no price');
  return { price: meta.regularMarketPrice, prev: meta.chartPreviousClose || meta.previousClose || null, name: meta.shortName || meta.longName || sym, at: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : null, tp: meta.currentTradingPeriod || null };
}
const RANGES = { '5d': '1d', '1mo': '1d', '3mo': '1d', '6mo': '1d', ytd: '1d', '1y': '1d', '5y': '1wk' };
async function history(sym, range) {
  const r = await fetch('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(sym) + '?range=' + range + '&interval=' + RANGES[range], { headers: { 'User-Agent': 'Mozilla/5.0 (Tally)' } });
  if (!r.ok) throw new Error('source ' + r.status);
  const m = (((await r.json()).chart || {}).result || [])[0];
  const ts = (m && m.timestamp) || [], ind = m && m.indicators || {};
  const close = ((ind.quote || [])[0] || {}).close || [];
  const c = close; // plain closes, so the line meets today's price (adjusted closes shift older prices down for dividends)
  const out = []; ts.forEach((t, i) => { if (typeof c[i] === 'number') out.push([t, Math.round(c[i] * 10000) / 10000]); });
  if (!out.length) throw new Error('no history');
  return out;
}
function marketState(q) {
  const p = q && q.tp && q.tp.regular, now = Date.now() / 1000;
  if (p && now >= p.start && now < p.end) return 'US market open';
  const t = q && q.at ? new Date(q.at) : null;
  return t ? 'US market closed · ' + t.toLocaleString('en-US', { timeZone: 'Asia/Dubai', weekday: 'short', hour: 'numeric', minute: '2-digit' }) : 'US market closed';
}
module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const h = new URL(req.url, 'http://x').searchParams.get('h');
  const syms = [...new Set(String(new URL(req.url, 'http://x').searchParams.get('s') || '').toUpperCase().split(',').filter(x => /^[A-Z0-9.^=-]{1,12}$/.test(x)))].slice(0, 12);
  if (h) {
    if (!RANGES[h]) { res.statusCode = 400; return res.end(JSON.stringify({ error: 'range' })); }
    const gh = await Promise.allSettled(syms.map(x => history(x, h)));
    const hist = {}; gh.forEach((g, i) => { if (g.status === 'fulfilled') hist[syms[i]] = g.value; });
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    res.statusCode = Object.keys(hist).length || !syms.length ? 200 : 502;
    return res.end(JSON.stringify({ hist }));
  }
  const got = await Promise.allSettled(syms.map(quote));
  const quotes = {};
  got.forEach((g, i) => { if (g.status === 'fulfilled') { const q = g.value; quotes[syms[i]] = { price: q.price, prev: q.prev, name: q.name, at: q.at, state: marketState(q) }; } });
  res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
  res.statusCode = Object.keys(quotes).length || !syms.length ? 200 : 502;
  res.end(JSON.stringify({ quotes }));
};
