/* Investments: reading a Schwab "Positions" export (CSV) and working out value and gain/loss. Pure functions, no DOM.
   Shown where /config.js lists features: ['invest'] (api/_cfg.js: the original site only). Tally never signs in to Schwab:
   you export the CSV from the Positions page and Tally reads it. Live prices come from /api/stocks (public quotes by ticker). */
(function (root) {
  // One CSV line → cells. Handles "quoted, cells" and "" inside quotes.
  function cells(line) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"') q = true;
      else if (ch === ',') { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map(s => s.trim());
  }
  // "$1,234.56" → 1234.56; "-$28.70" → -28.7; "($5.00)" → -5; "--", "N/A", "" → null
  function num(s) {
    let t = String(s == null ? '' : s).trim(); if (!t || /^(--|n\/a)$/i.test(t)) return null;
    let neg = false; if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
    t = t.replace(/[$,%\s]/g, ''); if (t[0] === '-') { neg = !neg; t = t.slice(1); } else if (t[0] === '+') t = t.slice(1);
    const n = Number(t); return t && isFinite(n) ? (neg ? -n : n) : null;
  }
  // "2026/12/07" or "12/07/2026" → "2026-12-07"
  function isoDay(s) {
    let m = String(s || '').match(/(\d{4})[\/-](\d{1,2})[\/-](\d{1,2})/); if (m) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + m[1].padStart(2, '0') + '-' + m[2].padStart(2, '0');
    return null;
  }
  // Find the column whose header starts with one of the names ("Qty (Quantity)" → qty)
  function col(head, ...names) { const h = head.map(x => x.toLowerCase()); for (const n of names) { const i = h.findIndex(x => x === n || x.startsWith(n + ' ') || x.startsWith(n + ' (')); if (i >= 0) return i; } return -1; }

  /* parseSchwab(text) → { accounts: [{ name, asOf, positions: [{ sym, desc, qty, price, value, cost, type }], cash, total }] } or null.
     Works with one account ("Positions for account Individual ...123 as of 11:00 PM ET, 2026/12/07") and the All-Accounts export,
     where each account's table has its name on the line above its header row. */
  function parseSchwab(text) {
    const lines = String(text || '').replace(/^﻿/, '').split(/\r?\n/);
    let asOf = null, title = null;
    const first = lines.find(l => l.trim());
    if (first) {
      const c = cells(first)[0] || '';
      const m = c.match(/positions for (?:account )?(.+?)\s+as of\s+(.+)$/i);
      if (m) { title = m[1].trim(); asOf = isoDay(m[2]); }
      else if (/as of/i.test(c)) asOf = isoDay(c);
    }
    const accounts = []; let acct = null, head = null, ix = null;
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i]; if (!raw.trim()) continue;
      const row = cells(raw); while (row.length && row[row.length - 1] === '') row.pop();
      if (row[0] && /^symbol$/i.test(row[0]) && row.length > 3) {
        head = row;
        ix = { sym: 0, desc: col(head, 'description'), qty: col(head, 'qty', 'quantity'), price: col(head, 'price'), value: col(head, 'mkt val', 'market value'), cost: col(head, 'cost basis'), type: col(head, 'asset type', 'security type') };
        // The name is the nearest single-cell line above (All-Accounts export); otherwise the title line
        let name = null;
        for (let k = i - 1; k >= 0; k--) { const c = cells(lines[k]).filter(Boolean); if (!c.length) continue; if (c.length === 1 && !/positions for/i.test(c[0])) name = c[0]; break; }
        acct = { name: name || title || 'Schwab', asOf, positions: [], cash: 0, total: null };
        accounts.push(acct); continue;
      }
      if (!acct || !ix) continue;
      const sym = row[0] || '';
      if (/^cash\b/i.test(sym)) { acct.cash += num(row[ix.value]) || 0; continue; }
      if (/total/i.test(sym)) { acct.total = num(row[ix.value]); continue; }
      if (row.length < 3) { acct = null; continue; } // a new section's name line; the next header starts it
      const qty = num(row[ix.qty]); if (!sym || qty == null) continue;
      acct.positions.push({ sym: sym.toUpperCase(), desc: ix.desc >= 0 ? row[ix.desc] : '', qty, price: ix.price >= 0 ? num(row[ix.price]) : null, value: ix.value >= 0 ? num(row[ix.value]) : null, cost: ix.cost >= 0 ? num(row[ix.cost]) : null, type: ix.type >= 0 ? row[ix.type] : '' });
    }
    const got = accounts.filter(a => a.positions.length || a.cash);
    return got.length ? { accounts: got } : null;
  }

  /* value(positions, quotes, cash) → rows with live value and gain/loss, plus totals.
     quotes: { SYM: { price, prev } } from /api/stocks. A holding without a live quote uses the price from the CSV (stale: true). */
  function value(positions, quotes, cash) {
    quotes = quotes || {};
    const rows = (positions || []).map(p => {
      const q = quotes[p.sym], live = q && typeof q.price === 'number';
      const price = live ? q.price : p.price != null ? p.price : (p.value != null && p.qty ? p.value / p.qty : null);
      const val = price != null ? price * p.qty : null;
      const cost = p.cost != null ? p.cost : null;
      const gain = val != null && cost != null ? val - cost : null;
      const day = live && q.prev ? (q.price - q.prev) * p.qty : null;
      return Object.assign({}, p, { live, stale: !live, price, val, gain, gainPct: gain != null && cost ? gain / cost * 100 : null, day, dayPct: live && q.prev ? (q.price - q.prev) / q.prev * 100 : null });
    });
    const sum = f => rows.reduce((a, r) => a + (r[f] || 0), 0);
    const invested = sum('val'), withCost = rows.filter(r => r.cost != null && r.val != null);
    const cost = withCost.reduce((a, r) => a + r.cost, 0), gain = withCost.reduce((a, r) => a + r.gain, 0);
    const dayRows = rows.filter(r => r.day != null), day = dayRows.reduce((a, r) => a + r.day, 0), dayBase = dayRows.reduce((a, r) => a + (r.val - r.day), 0);
    const total = invested + (cash || 0);
    rows.forEach(r => { r.weight = total ? (r.val || 0) / total * 100 : null; });
    return { rows, invested, cash: cash || 0, total, cost, gain, gainPct: cost ? gain / cost * 100 : null, day: dayRows.length ? day : null, dayPct: dayRows.length && dayBase ? day / dayBase * 100 : null, live: rows.some(r => r.live), allLive: rows.length > 0 && rows.every(r => r.live) };
  }

  /* series(positions, cash, hist) → [{ d: 'YYYY-MM-DD', v }]: what today's shares (plus today's cash) were worth on each trading day.
     hist: { SYM: [[unix seconds, close], …] } from /api/stocks?h=…. A day a ticker didn't trade keeps its last close; the line starts
     once every ticker has a price. Holdings with no history are left out (missing lists them). */
  function series(positions, cash, hist) {
    hist = hist || {};
    const ps = (positions || []).filter(p => hist[p.sym] && hist[p.sym].length), missing = (positions || []).filter(p => !(hist[p.sym] && hist[p.sym].length)).map(p => p.sym);
    if (!ps.length) return { points: [], missing };
    const day = t => new Date(t * 1000).toISOString().slice(0, 10);
    const per = ps.map(p => { const m = new Map(); hist[p.sym].forEach(([t, c]) => m.set(day(t), c)); return m; });
    const days = [...new Set(per.flatMap(m => [...m.keys()]))].sort();
    const last = ps.map(() => null), points = [];
    days.forEach(d => {
      per.forEach((m, i) => { if (m.has(d)) last[i] = m.get(d); });
      if (last.some(x => x == null)) return;
      points.push({ d, v: Math.round((ps.reduce((a, p, i) => a + p.qty * last[i], 0) + (cash || 0)) * 100) / 100 });
    });
    return { points, missing };
  }
  /* compare(points, closes, live) → one value per point: an index (closes: [[unix seconds, close], …]) scaled to start at points[0].v.
     A day it didn't trade keeps its last close; live, if given, is its price for the last point. null if it has no price by the first day. */
  function compare(points, closes, live) {
    if (!points || !points.length || !closes || !closes.length) return null;
    const cs = closes.map(([t, c]) => [new Date(t * 1000).toISOString().slice(0, 10), c]);
    let i = 0, last = null, base = null; const out = [];
    for (const p of points) {
      while (i < cs.length && cs[i][0] <= p.d) last = cs[i++][1];
      if (last == null) return null;
      if (base == null) base = last;
      out.push(points[0].v * last / base);
    }
    if (typeof live === 'number' && out.length > 1) out[out.length - 1] = points[0].v * live / base;
    return out;
  }
  // Round numbers for a y axis: about n steps from lo to hi
  function ticks(lo, hi, n) {
    if (!(hi > lo)) { hi = lo + 1; }
    const raw = (hi - lo) / (n || 4), mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw);
    const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, out = [];
    for (let v = a; v <= b + step * 1e-6; v += step) out.push(Math.round(v * 1e6) / 1e6);
    return { step, ticks: out, lo: a, hi: b };
  }

  /* xTicks(first, last, widthPx) → [{ d: 'YYYY-MM-DD', label }]: labels on real boundaries, never repeated.
     Over about 13 months: each Jan 1 ("2024"). Over 6 weeks: each 1st of the month ("Mar", January as "Jan 2026").
     Shorter: each Monday ("Nov 10"). A week or less: each weekday ("Mon 15"). Thinned to fit (about 60px a label), keeping the evenly spaced ones (Jan stays). */
  function xTicks(first, last, width) {
    const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const P = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
    const iso = t => t.toISOString().slice(0, 10);
    const a = P(first), b = P(last), days = (b - a) / 864e5, fit = Math.max(2, Math.floor((width || 600) / 60));
    let out = [], unit;
    if (days > 400) { unit = 'y'; for (let y = a.getUTCFullYear() + 1; y <= b.getUTCFullYear(); y++) out.push({ d: y + '-01-01', label: String(y), k: y }); }
    else if (days > 42) { unit = 'm'; for (let t = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 1)); t <= b; t = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1))) out.push({ d: iso(t), label: t.getUTCMonth() ? MON[t.getUTCMonth()] : 'Jan ' + t.getUTCFullYear(), k: t.getUTCMonth() }); }
    else if (days <= 10) { unit = 'd'; const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']; for (const t = new Date(a); t <= b; t.setUTCDate(t.getUTCDate() + 1)) if (t.getUTCDay() % 6) out.push({ d: iso(t), label: DOW[t.getUTCDay()] + ' ' + t.getUTCDate(), k: out.length }); }
    else { unit = 'w'; const t = new Date(a); t.setUTCDate(t.getUTCDate() + ((8 - t.getUTCDay()) % 7 || 7)); for (; t <= b; t.setUTCDate(t.getUTCDate() + 7)) out.push({ d: iso(t), label: MON[t.getUTCMonth()] + ' ' + t.getUTCDate(), k: out.length }); }
    const steps = unit === 'y' ? [1, 2, 5, 10] : unit === 'm' ? [1, 2, 3, 6, 12] : unit === 'd' ? [1, 2, 3] : [1, 2, 4, 8];
    const step = steps.find(s => Math.ceil(out.length / s) <= fit) || steps[steps.length - 1];
    if (step > 1) out = out.filter(x => x.k % step === 0);
    return out.map(x => ({ d: x.d, label: x.label }));
  }

  const api = { parseSchwab, value, series, compare, ticks, xTicks, num, cells, isoDay };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyInvest = api;
})(typeof window !== 'undefined' ? window : globalThis);
