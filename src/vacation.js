/* Vacation: each person's start date and unused vacation days. Pure functions, no DOM: the page is in src/app.js
   (More → Work → Vacation), the tests in tests/vacation.test.js.

   One synced item per person, type:'vacp':
   - title: name, hired: 'YYYY-MM-DD' (start date, for the final payout), rate: days a year (default 22)
   - open: { d: 'YYYY-MM-DD', bal } the balance on the last row of the old Excel sheet (or 0 on the start date for someone new).
     From there Tally adds rate/12 days every month on that day of the month (the anniversary day) and takes off each vacation.
   - hist: [[date, earned, vacation dates, days used, balance, note]] the old sheet's rows, kept as they were (read-only)
   - leaves: [{ id, from, to, days, note }] vacation taken or booked since. days = Mon–Fri between from and to (5 a week,
     American style) unless typed in. A vacation comes off the balance on its first day.
   - shiftId: the same person in Shifts (vacations show there as Vacation), left: 'YYYY-MM-DD' if they've left,
     checked: true once you've looked over a sheet that stopped being kept up */
(function (root) {
  const DAY = 86400000;
  const ms = s => { const [y, m, d] = String(s).split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const isISO = s => /^\d{4}-\d\d-\d\d$/.test(String(s || ''));
  const r2 = n => Math.round(n * 100) / 100;
  // Mon–Fri days from a to b, both counted
  function workdays(a, b) {
    if (!isISO(a)) return 0; if (!isISO(b) || b < a) b = a;
    let n = 0; for (let t = ms(a), e = ms(b); t <= e; t += DAY) { const w = new Date(t).getUTCDay(); if (w && w < 6) n++; }
    return n;
  }
  const leaveDays = l => (l && l.days !== undefined && l.days !== '' && isFinite(Number(l.days))) ? Number(l.days) : workdays(l && l.from, l && l.to);
  // The monthly dates days are added after `from`, up to and including `upTo`, on from's day of the month (the 31st is the month's last day in shorter months)
  function accrualDates(from, upTo) {
    const out = []; if (!isISO(from) || !isISO(upTo) || upTo <= from) return out;
    const [y0, m0, d0] = from.split('-').map(Number);
    for (let k = 1; k < 1200; k++) {
      const y = y0 + Math.floor((m0 - 1 + k) / 12), m = (m0 - 1 + k) % 12, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      const d = y + '-' + String(m + 1).padStart(2, '0') + '-' + String(Math.min(d0, last)).padStart(2, '0');
      if (d > upTo) break; out.push(d);
    }
    return out;
  }
  const perMonth = p => (Number(p.rate) || 22) / 12;
  // Everything since the old sheet, oldest first, with the balance after each line: { d, kind: 'open'|'earn'|'leave', days, bal, leave }
  // upTo: last day counted (accruals up to it, vacations that start on or before it). Leaves after the person left aren't counted.
  function ledger(p, upTo) {
    const o = p.open || {}, start = isISO(o.d) ? o.d : (isISO(p.hired) ? p.hired : '');
    const end = p.left && p.left < upTo ? p.left : upTo;
    const ev = [];
    accrualDates(start, end).forEach(d => ev.push({ d, kind: 'earn', days: perMonth(p) }));
    (p.leaves || []).forEach(l => { if (isISO(l.from) && l.from <= end) ev.push({ d: l.from, kind: 'leave', days: -leaveDays(l), leave: l }); });
    ev.sort((a, b) => a.d.localeCompare(b.d) || (a.kind === 'earn' ? -1 : 1));
    let bal = Number(o.bal) || 0; const rows = [{ d: start, kind: 'open', days: 0, bal: r2(bal) }];
    ev.forEach(e => { bal += e.days; rows.push(Object.assign(e, { bal: r2(bal) })); });
    return rows;
  }
  const balanceOn = (p, d) => { const L = ledger(p, d); return L[L.length - 1].bal; };
  // Vacations that start after `today`: already booked, not yet taken
  const booked = (p, today) => (p.leaves || []).filter(l => isISO(l.from) && l.from > today).reduce((a, l) => a + leaveDays(l), 0);
  // The old sheet stopped being kept up: its last row is more than ~2 months before today (and nothing's been added since).
  // Someone added in Tally (no old sheet) is never flagged.
  function stale(p, today) {
    if (p.checked || p.left || !(p.hist || []).length || !p.open || !isISO(p.open.d) || (p.leaves || []).length) return false;
    return (ms(today) - ms(p.open.d)) / DAY > 62;
  }
  // Years, months and days from start to end (for "how long they've worked here")
  function service(start, end) {
    if (!isISO(start) || !isISO(end) || end < start) return '';
    const [a, b] = [start, end].map(s => s.split('-').map(Number));
    let y = b[0] - a[0], m = b[1] - a[1], d = b[2] - a[2];
    if (d < 0) { m--; d += new Date(Date.UTC(b[0], b[1] - 1, 0)).getUTCDate(); }
    if (m < 0) { y--; m += 12; }
    const part = (n, w) => n ? n + ' ' + w + (n === 1 ? '' : 's') : '';
    return [part(y, 'year'), part(m, 'month'), y ? '' : part(d, 'day')].filter(Boolean).join(', ') || '0 days';
  }
  // An import file: { people: [{ name, hired, open: { d, bal }, hist, leaves, note }] } → clean person objects (no ids)
  function parseImport(j) {
    const ps = (j && Array.isArray(j.people)) ? j.people : null; if (!ps) throw new Error('No people in this file');
    return ps.filter(x => x && x.name).map(x => ({
      title: String(x.name).trim(), hired: isISO(x.hired) ? x.hired : '', rate: Number(x.rate) || 22, note: String(x.note || ''),
      open: { d: isISO(x.open && x.open.d) ? x.open.d : (isISO(x.hired) ? x.hired : ''), bal: r2(Number(x.open && x.open.bal) || 0) },
      hist: Array.isArray(x.hist) ? x.hist.filter(Array.isArray).map(r => r.slice(0, 6).map(v => v === null || v === undefined ? '' : v)) : [],
      leaves: Array.isArray(x.leaves) ? x.leaves.filter(l => l && isISO(l.from)).map(l => ({ from: l.from, to: isISO(l.to) ? l.to : l.from, days: l.days, note: String(l.note || '') })) : []
    }));
  }
  const fmtDays = n => { const v = r2(Number(n) || 0); return (Math.abs(v - Math.round(v)) < 0.005 ? String(Math.round(v)) : v.toFixed(2).replace(/0$/, '')); };
  const api = { workdays, leaveDays, accrualDates, ledger, balanceOn, booked, stale, service, parseImport, fmtDays, isISO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyVacation = api;
})(typeof window !== 'undefined' ? window : globalThis);
