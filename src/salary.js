/* Salary history: what each person earned on any day, and what a pay period owes them. Pure functions, no DOM.
   A roster person can have hist: [{ id, date: 'YYYY-MM-DD' | '', kind: 'start' | 'raise' | 'change' | 'left', usd, housing, note }]
   - usd and housing are yearly US dollars, from that date on ('' = since before the records begin).
   - 'left' is the last day worked: pay stops the day after.
   - Without any history the roster's own usd / housing are used, unchanged (the way Payments always worked). */
(function (root) {
  const KINDS = [['start', 'Started'], ['raise', 'Raise'], ['change', 'Change'], ['left', 'Left (last day)']];
  const KIND_NAME = Object.fromEntries(KINDS);
  const DAY = 86400000;
  const ms = iso => { const [y, m, d] = String(iso).split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const addDays = (s, n) => iso(ms(s) + n * DAY);
  const days = (a, b) => Math.round((ms(b) - ms(a)) / DAY) + 1; // a to b, both days counted
  const num = v => Number(v) || 0;
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const total = e => num(e.usd) + num(e.housing);

  // History in date order; a "left" line counts from the day after the last day
  const from = e => !e.date ? '' : e.kind === 'left' ? addDays(e.date, 1) : e.date;
  function sorted(hist) {
    return (hist || []).filter(e => e && (e.date === '' || /^\d{4}-\d{2}-\d{2}$/.test(e.date || ''))).slice()
      .sort((a, b) => from(a).localeCompare(from(b)) || (a.kind === 'left' ? 1 : 0) - (b.kind === 'left' ? 1 : 0));
  }
  const has = r => !!(r && r.hist && sorted(r.hist).length);

  // Yearly salary and housing on a day: { usd, housing, on (being paid), entry }
  function at(r, day) {
    const hs = sorted(r && r.hist);
    if (!hs.length) return { usd: num(r && r.usd), housing: num(r && r.housing), on: true, entry: null };
    let e = null; for (const h of hs) if (from(h) <= day) e = h;
    if (!e) return hs.some(h => h.kind === 'start') ? { usd: 0, housing: 0, on: false, entry: null, before: true } // not started yet
      : { usd: num(hs[0].usd), housing: num(hs[0].housing), on: true, entry: hs[0] }; // before the first line: the earliest amount known
    if (e.kind === 'left') return { usd: 0, housing: 0, on: false, entry: e, left: true };
    return { usd: num(e.usd), housing: num(e.housing), on: true, entry: e };
  }

  // What one pay period owes, in dirhams: each day at that day's yearly rate.
  // freq '2w' → yearly ÷ 26, split over the days in the period; 'mo' → yearly ÷ 12, split over the days in the month.
  // A steady salary comes out exactly yearly ÷ 26 (or ÷ 12); a change mid-period is split by days.
  function payFor(r, start, end, rate, freq) {
    const div = freq === 'mo' ? 12 : 26, k = num(rate) || 3.67;
    if (!has(r) || !start || !end || end < start) { const a = at(r, end || start || '9999-12-31'); return { amount: r2(total(a) * k / div), split: false, changes: [], off: !a.on }; }
    const n = days(start, end), hs = sorted(r.hist);
    const changes = hs.filter(h => from(h) > start && from(h) <= end);
    let sum = 0, d = start, cur = at(r, start);
    // walk from change to change instead of day by day
    const edges = changes.map(from).concat([addDays(end, 1)]);
    for (const edge of edges) { const len = days(d, edge) - 1; sum += total(cur) * len; d = edge; cur = at(r, d); }
    return { amount: r2(sum * k / div / n), split: changes.length > 0, changes, off: sum === 0, days: n };
  }

  // The person's story: every line with the change from the line before, newest last
  function story(r) {
    const hs = sorted(r && r.hist); let prev = null;
    return hs.map(e => {
      const row = { e, kind: KIND_NAME[e.kind] || e.kind, total: e.kind === 'left' ? 0 : total(e), pct: null, salPct: null };
      if (prev && e.kind !== 'left' && total(prev)) { row.pct = total(e) / total(prev) - 1; if (num(prev.usd)) row.salPct = num(e.usd) / num(prev.usd) - 1; }
      if (e.kind !== 'left') prev = e;
      return row;
    });
  }
  // The most recent pay rise on or before a day (a line paying more in total than the one before)
  function lastRaise(r, day) {
    const rs = story(r).filter(x => x.pct != null && x.pct > 0.0001 && (!day || from(x.e) <= day));
    return rs.length ? rs[rs.length - 1] : null;
  }
  // "2 years, 3 months" between two days
  function span(a, b) {
    if (!a || !b || b < a) return '';
    const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
    let m = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0); const y = Math.floor(m / 12); m -= y * 12;
    if (!y && !m) { const n = days(a, b) - 1; return n + ' day' + (n === 1 ? '' : 's'); }
    return [y ? y + ' year' + (y === 1 ? '' : 's') : '', m ? m + ' month' + (m === 1 ? '' : 's') : ''].filter(Boolean).join(', ');
  }

  // "1 year, 3 months, 22 days": length of service, counted like Excel's DATEDIF (whole years, whole months, days left over)
  function service(a, b) {
    if (!a || !b || b < a) return '';
    const [y1, m1, d1] = a.split('-').map(Number), [y2, m2, d2] = b.split('-').map(Number);
    let m = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
    const mark = Date.UTC(y1, m1 - 1 + m, Math.min(d1, new Date(Date.UTC(y1, m1 + m, 0)).getUTCDate())), y = Math.floor(m / 12); m -= y * 12;
    const n = Math.round((ms(b) - mark) / DAY), w = (v, s) => v + ' ' + s + (v === 1 ? '' : 's');
    return [w(y, 'year'), w(m, 'month'), w(n, 'day')].join(', ');
  }

  const api = { KINDS, KIND_NAME, sorted, has, at, payFor, story, lastRaise, span, service, from, addDays, days };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallySalary = api;
})(typeof window !== 'undefined' ? window : globalThis);
