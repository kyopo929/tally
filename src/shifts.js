/* Shifts: a crew roster by shift (Day / Evening / Night / Flex), checked against your rules and filled in for you.
   Pure functions, no DOM: the page is in src/app.js (More → Shifts), the tests in tests/shifts.test.js.

   cfg (one synced item, type:'shiftcfg'):
   - shifts: [{ code: 'D'|'E'|'N', name, time, need }]  need = people needed every day (Night: 0, so only on days you mark)
   - people: [{ id, name, can: { D, E, N, F }, off: [weekday 0=Sun..6], keepOff, days }]
       can: 2 = first choice for that shift, 1 = only when needed, 0 (or missing) = never. F = Flex (in as needed, no fixed hours).
       off: their usual days off; keepOff: never move them. days: days a week (default week.days).
   - week: { start: 0 (Sunday), days: 5 }
   - rules: how strictly each rule is kept: 'must' (a problem if broken), 'try' (Fill in avoids it, shown as a note), 'off'
       week: everyone works their days a week (counted per week, from week.start)  rest: no day shift the morning after an evening or a night
       row: no more than rules.maxRow days in a row (default 6)
   - pattern: { personId: [7 codes, by weekday 0=Sun] } the normal week: Fill in sticks to it unless something (a vacation,
       a comp day, a night that's needed) means it can't. Missing or '' = no preference that day.
   - Comp days (code PTO, shown "Comp day"): everyone gets rules.compPerMonth a month (default 1), to take or not. A comp day
       counts as a working day. Taking more than that in a month is a note. (balances: taken / left per month)
   - rules.comp: true (default) = days owed: a week with more days than someone's days a week isn't a problem, they're owed
       those days off; a later week with fewer days takes them back. A short week with nothing owed is a problem.
   - people[].since: the day they were added; weeks starting before it don't count toward their days a week
   - ok: { key: true } single exceptions you allowed ("Allow" on a problem): that one isn't counted or shown as a problem again
     key = kind|date|person (cover: cover|date|shift). (rest.NE from older saves becomes rules.ne 'off'.)
   - from: first day shown (moved back to the start of its week), weeks: how many weeks
   - days: { 'YYYY-MM-DD': { label, note, D, E, N } } per-day changes: a label ("Rehearsal night") and how many are needed
   - grid: { 'YYYY-MM-DD': { personId: 'D'|'E'|'N'|'F'|'off'|'PTO'|'VAC' } }  PTO is shown as "Comp day", VAC as "Vacation"
   - view: 'month' (default), '3m' (three months) or 'week' (`weeks` weeks from `from`); month views start at `from`'s month
   - shifts[].show: 'always' or 'auto' (only shown where it's needed or someone is on it: Night by default)
   - lock: { 'YYYY-MM-DD': { personId: true } } cells you set yourself: Fill in never changes them. PTO is always yours.
   - final: { 'YYYY-MM-DD': true } days marked final: nothing changes them (Fill in, Paste, Clear, Make all Auto,
     the vacation list) and the day pop-up is read-only until you unlock it
   - people[].away: [{ from, to, note }] time off (vacation, leave): every working day from–to is PTO (their usual days off stay off), kept like a cell you set
     (lock value 'away', so taking the dates out of the list frees those days again). */
(function (root) {
  const CODES = ['D', 'E', 'N', 'F', 'off', 'PTO', 'VAC', 'SICK'];
  // days off: off = their weekend; PTO = comp day, VAC = vacation, SICK = sick (put in afterwards). The last three are
  // yours (never moved by Fill in) and count as working days.
  const AWAY = c => c === 'PTO' || c === 'VAC' || c === 'SICK';
  const WORK = c => c === 'D' || c === 'E' || c === 'N' || c === 'F' || AWAY(c); // comp days and vacation count as working days
  const COVER = ['D', 'E', 'N'];
  const DAY = 86400000;
  const ms = s => { const [y, m, d] = String(s).split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const addDays = (s, n) => iso(ms(s) + n * DAY);
  const weekday = s => new Date(ms(s)).getUTCDay();
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const label = s => WD[weekday(s)] + ' ' + Number(s.slice(8)) + ' ' + MON[Number(s.slice(5, 7)) - 1]; // "Tue 15 Dec"

  function defaults() {
    return {
      shifts: [{ code: 'D', name: 'Day', time: '05:00–14:00', need: 1, show: 'always' }, { code: 'E', name: 'Evening', time: '15:00–23:00', need: 1, show: 'always' }, { code: 'N', name: 'Night', time: '23:00–05:00', need: 0, show: 'auto' }],
      people: [], week: { start: 0, days: 5 }, rules: { week: 'must', rest: 'try', ne: 'try', row: 'try', maxRow: 6, comp: true, compPerMonth: 1 }, pattern: {}, ok: {}, from: '', weeks: 3, days: {}, grid: {}, lock: {}
    };
  }
  // Fill in anything missing (older saves, a new install)
  function norm(c) {
    const d = defaults(), raw = c || {}; c = Object.assign(d, raw);
    c.shifts = d.shifts.map(s => Object.assign({}, s, (c.shifts || []).find(x => x && x.code === s.code) || {}));
    c.week = Object.assign({ start: 0, days: 5 }, c.week || {});
    const r0 = Object.assign({}, raw.rules || {}); if (r0.ne === undefined && raw.rest && raw.rest.NE) r0.ne = 'off'; delete c.rest;
    c.rules = Object.assign({ week: 'must', rest: 'try', ne: 'try', row: 'try', maxRow: 6, comp: true, compPerMonth: 1 }, r0); c.ok = c.ok || {}; c.pattern = c.pattern || {};
    c.people = (c.people || []).filter(p => p && p.id).map(p => Object.assign({ name: '', can: {}, off: [], keepOff: false }, p));
    c.people.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' })); // alphabetical everywhere
    c.days = c.days || {}; c.grid = c.grid || {}; c.lock = c.lock || {}; c.final = c.final || {}; c.weeks = Math.max(1, Math.min(12, Number(c.weeks) || 3));
    c.view = ['month', '3m', 'week'].includes(c.view) ? c.view : 'month';
    delete c._owed; delete c._sn; // working caches, never saved
    // Time off: clear the days the list put in before, then put the list's days in again
    Object.keys(c.lock).forEach(d => Object.keys(c.lock[d] || {}).forEach(id => { if (c.lock[d][id] === 'away' && !c.final[d]) { delete c.lock[d][id]; if (AWAY((c.grid[d] || {})[id])) delete c.grid[d][id]; } }));
    c.people.forEach(p => { p.away = (p.away || []).filter(a => a && /^\d{4}-\d\d-\d\d$/.test(a.from || ''));
      p.away.forEach(a => { const to = /^\d{4}-\d\d-\d\d$/.test(a.to || '') && a.to >= a.from ? a.to : a.from;
        // their usual days off stay off: PTO counts as a working day, so it only goes on days they'd work
        for (let d = a.from, n = 0; d <= to && n < 400; d = addDays(d, 1), n++) { if ((p.off || []).includes(weekday(d)) || c.final[d]) continue; c.grid[d] = Object.assign({}, c.grid[d] || {}, { [p.id]: 'VAC' }); c.lock[d] = Object.assign({}, c.lock[d] || {}, { [p.id]: 'away' }); } }); });
    return c;
  }
  // The first day shown: `from` moved back to the start of its week
  const toWeekStart = (c, d) => addDays(d, -((weekday(d) - (c.week.start || 0) + 7) % 7));
  function start(c, today) { return toWeekStart(c, c.view === 'week' ? (c.from || today || iso(Date.now())) : months(c, today)[0] + '-01'); }
  // The months a month view shows: ['YYYY-MM', …]
  function months(c, today) {
    const f = (c.from || today || iso(Date.now())).slice(0, 7), n = c.view === '3m' ? 3 : 1, out = [];
    let [y, m] = f.split('-').map(Number); for (let i = 0; i < n; i++) { out.push(y + '-' + String(m).padStart(2, '0')); m++; if (m > 12) { m = 1; y++; } }
    return out;
  }
  const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return iso(Date.UTC(y, m, 0)); };
  // Every day shown, in whole weeks (so each week's days can be counted): the weeks of the month(s), or `weeks` weeks
  function dates(c, today) {
    const s = start(c, today), out = [];
    if (c.view === 'week') { for (let i = 0; i < c.weeks * 7; i++) out.push(addDays(s, i)); return out; }
    const ms = months(c, today), end = monthEnd(ms[ms.length - 1]);
    for (let d = s; d <= end || out.length % 7; d = addDays(d, 1)) out.push(d);
    return out;
  }
  // Any range, whole weeks around it (for printing)
  function datesBetween(c, from, to) { const out = []; for (let d = toWeekStart(c, from); d <= to || out.length % 7; d = addDays(d, 1)) out.push(d); return out; }
  const shiftOf = (c, code) => c.shifts.find(s => s.code === code);
  // How many people a shift needs on a day (the day's own number wins)
  function need(c, d, code) {
    const o = (c.days[d] || {})[code];
    if (o !== undefined && o !== null && o !== '') return Math.max(0, Number(o) || 0);
    const s = shiftOf(c, code); return s ? Number(s.need) || 0 : 0; // (shifts is a 3-item list)
  }
  const at = (c, g, d, pid) => ((g[d] || {})[pid]) || 'off';
  const isFinal = (c, d) => !!((c.final || {})[d]);
  const locked = (c, d, pid) => isFinal(c, d) || !!((c.lock[d] || {})[pid]) || AWAY(at(c, c.grid, d, pid));
  const lvl = (p, code) => code === 'off' ? 2 : Number((p.can || {})[code]) || 0; // 2 first choice, 1 if needed, 0 never
  const daysFor = (c, p) => Number(p.days) || Number(c.week.days) || 5;
  const isOffDay = (p, d) => (p.off || []).includes(weekday(d));

  /* ---- the rules, scored: hard problems weigh 1000, soft ones a few points ---- */
  // over: an extra person on a shift is fine (several people can share one), it only spreads people out a little.
  // Flex is for someone who can't be on their own shift that day (after nights, say) but still needs their days:
  // cheap for people whose first choice it is, otherwise used only when nothing else fits.
  const W = { cover: 3000, keepOff: 1000, never: 1000, over: 2, second: 4, flex1: 2, flex2: 9, offPref: 20, lone: 6, change: 3, night2: 1, pat: 12, extra: 60 };
  const STR = { must: 1000, try: 40, off: 0 }; // how much breaking a rule costs, by how strictly you want it kept (an uncovered shift costs more than any of them)
  // back-to-back shifts on Try to are allowed but kept rare: they cost far more than other Try to rules
  const TRYW = { rest: 250, ne: 250 };
  const R = (c, k) => c.rules[k] === 'try' ? TRYW[k] || STR.try : STR[c.rules[k]] !== undefined ? STR[c.rules[k]] : 1000;
  const RULES = [['week', 'Days a week'], ['rest', 'No day shift the morning after an evening or a night'], ['row', 'Days in a row at most']];
  // Split in two so Fill in can rescore only what a change touches: one day's cover, one person's run of days
  function dayScore(c, g, ds, i, list) {
    const P = c.people, d = ds[i], row = g[d] || {}; let s = 0;
    for (let k = 0; k < 3; k++) {
      const code = COVER[k], n = need(c, d, code); let have = 0;
      for (let j = 0; j < P.length; j++) if (row[P[j].id] === code) have++;
      if (have < n) { const key = 'cover|' + d + '|' + code, ok = !!c.ok[key]; if (!ok) s += W.cover * (n - have); if (list) list.push({ d, pid: null, kind: 'cover', key, hard: true, allowed: ok, msg: label(d) + ': ' + shiftOf(c, code).name + ' not covered' }); }
      else if (have > n) s += W.over * (have - n);
    }
    return s;
  }
  function personScore(c, g, ds, j, list) {
    const P = c.people, nd = ds.length, p = P[j], id = p.id, lk = c.lock, offs = p.off || [], can = p.can || {}; let s = 0;
    // msg is a function so the words are only built when the problems are listed
    // an exception you allowed costs nothing and is listed as allowed
    const add = (w, d, kind, msg) => { if (!w) return; const key = kind + '|' + d + '|' + id, ok = !!c.ok[key]; if (!ok) s += w; if (list) list.push({ d, pid: id, kind, key, msg: msg(), hard: w >= 1000, allowed: ok }); };
    let nights = 0, streak = 0, prevWork = false; const pat = (c.pattern || {})[id];
    const vals = new Array(nd); for (let i = 0; i < nd; i++) vals[i] = (g[ds[i]] || {})[id] || 'off';
    for (let i = 0; i < nd; i++) {
      const d = ds[i], v = vals[i], nx = i + 1 < nd ? vals[i + 1] : null, wk = WORK(v);
      if (v === 'N') nights++;
      if (pat) { const want = pat[weekday(d)]; if (want && v !== want && !AWAY(v)) s += W.pat; }
      if (v === 'D' || v === 'E' || v === 'N' || v === 'F') {
        const l = Number(can[v]) || 0, mine = (lk[d] || {})[id];
        if (!l && !mine) add(W.never, d, 'never', () => p.name + ' doesn’t work ' + (v === 'F' ? 'Flex' : shiftOf(c, v).name) + ' (' + label(d) + ')');
        else if (v === 'F') s += l === 2 ? W.flex1 : W.flex2;
        else if (l === 1) s += W.second;
      }
      if (wk && !AWAY(v) && offs.length && offs.includes(weekday(d)) && !((lk[d] || {})[id] && !p.keepOff)) add(p.keepOff ? W.keepOff : W.offPref, d, 'offday', () => p.name + ' works on a usual day off (' + label(d) + ')');
      if (nx) {
        if (v === 'N' && nx === 'D') add(R(c, 'rest'), d, 'rest', () => p.name + ': Night ' + label(d) + ' → Day the next morning');
        else if (v === 'E' && nx === 'D') add(R(c, 'rest'), d, 'rest', () => p.name + ': Evening ' + label(d) + ' → Day the next morning');
        if (v !== nx && (v === 'D' || v === 'E' || v === 'N') && (nx === 'D' || nx === 'E' || nx === 'N')) s += W.change;
      }
      if (wk) { streak++; const mx = Number(c.rules.maxRow) || 6; if (streak === mx + 1) add(R(c, 'row'), d, 'row', () => p.name + ' works more than ' + mx + ' days in a row (to ' + label(d) + ')'); } else { streak = 0; if (prevWork && nx && WORK(nx)) s += W.lone; }
      prevWork = wk;
    }
    s += W.night2 * nights * nights;
    const want = daysFor(c, p);
    // Days owed: carried in from the weeks before what's shown, then week by week
    let owed = c.rules.comp === false ? 0 : owedBefore(c, p, ds[0]);
    for (let w = 0; w + 7 <= nd; w += 7) {
      if (p.since && ds[w] < p.since) continue; // weeks before they joined (or the first, partial one) aren't counted
      let n = 0; for (let i = w; i < w + 7; i++) if (WORK(vals[i])) n++;
      const k = ds[w], o0 = owed;
      if (n > want && c.rules.comp !== false) { // more days: they're owed them (a note, and Fill in avoids it)
        add(c.rules.week === 'off' ? 0 : W.extra * (n - want), k, 'extra', () => p.name + ' works ' + n + ' days in the week of ' + label(k) + ': owed ' + (n - want) + ' day' + (n - want === 1 ? '' : 's') + ' off later');
        if (!c.ok['extra|' + k + '|' + id]) owed += n - want;
      } else if (n < want && c.rules.comp !== false && owed >= want - n) { // fewer days, taking back days they were owed
        add(W.extra * (want - n), k, 'owedoff', () => p.name + ' works ' + n + ' days in the week of ' + label(k) + ', taking ' + (want - n) + ' owed day' + (want - n === 1 ? '' : 's') + ' off (' + o0 + ' owed)');
        owed -= want - n;
      } else if (n !== want) add(R(c, 'week') * Math.abs(n - want), k, 'week', () => p.name + ' works ' + n + ' day' + (n === 1 ? '' : 's') + ' in the week of ' + label(k) + ' (needs ' + want + ')');
    }
    // Comp days: rules.compPerMonth a month; more than that is a note
    const per = Number(c.rules.compPerMonth); if (per >= 0 && !isNaN(per)) {
      const byM = {}; for (let i = 0; i < nd; i++) if (vals[i] === 'PTO') { const m = ds[i].slice(0, 7); byM[m] = (byM[m] || 0) + 1; }
      Object.keys(byM).forEach(m => { if (byM[m] > per) add(W.extra * (byM[m] - per), m + '-01', 'comp', () => p.name + ' takes ' + byM[m] + ' comp days in ' + MONTHS[Number(m.slice(5)) - 1] + ' (' + per + ' a month)'); });
    }
    return s;
  }
  function score(c, g, ds, list) {
    let s = 0; for (let i = 0; i < ds.length; i++) s += dayScore(c, g, ds, i, list);
    for (let j = 0; j < c.people.length; j++) s += personScore(c, g, ds, j, list);
    return s;
  }
  // Problems to show: [{ d, pid, kind, key, msg, hard, allowed }]. hard = a 'must' rule; the rest are notes.
  // Soft preferences (second choice, more than needed…) aren't listed.
  function check(c, today) {
    c = norm(c); const list = []; score(c, c.grid, dates(c, today), list);
    return list.filter(x => x.msg && x.kind !== 'over');
  }

  /* ---- Fill in: keeps every cell you set, fills the rest to break as few rules as possible ---- */
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function solve(c, opts) {
    c = norm(JSON.parse(JSON.stringify(c))); opts = opts || {};
    const ds = dates(c, opts.today), P = c.people, rnd = rng(opts.seed || 1), iters = opts.iters || 60000, tries = opts.tries || 4;
    const opt = p => ['off'].concat(['D', 'E', 'N', 'F'].filter(k => lvl(p, k) > 0));
    // opts.from: days before it are history and stay as they are
    const free = []; ds.forEach((d, di) => P.forEach((p, pi) => { if (!locked(c, d, p.id) && !(opts.from && d < opts.from)) free.push([di, pi]); }));
    const base = {}; ds.forEach(d => { base[d] = {}; P.forEach(p => { if (locked(c, d, p.id) || (opts.from && d < opts.from)) base[d][p.id] = at(c, c.grid, d, p.id); }); });
    let best = null, bestS = Infinity;
    for (let t = 0; t < tries && free.length; t++) {
      // start: everyone works their usual pattern, on their first-choice shift
      const g = JSON.parse(JSON.stringify(base));
      free.forEach(([di, pi]) => { const p = P[pi], d = ds[di], o = opt(p); const first = o.filter(k => k !== 'off' && lvl(p, k) === 2); const pw = ((c.pattern || {})[p.id] || [])[weekday(d)]; g[d][p.id] = pw && o.includes(pw) ? pw : isOffDay(p, d) ? 'off' : (first.length ? first[Math.floor(rnd() * first.length)] : o[Math.floor(rnd() * o.length)]); });
      const dS = ds.map((d, i) => dayScore(c, g, ds, i)), pS = P.map((p, j) => personScore(c, g, ds, j)), idx = {}; P.forEach((p, j) => { idx[p.id] = j; });
      let cur = dS.reduce((a, b) => a + b, 0) + pS.reduce((a, b) => a + b, 0), T = 400;
      for (let k = 0; k < iters; k++) {
        T = 400 * Math.pow(0.02 / 400, k / iters);
        const [di, pi] = free[Math.floor(rnd() * free.length)], d = ds[di], p = P[pi], m = rnd(), undo = [];
        let dj = di, qj = pi;
        if (m < 0.45) { const o = opt(p), v = o[Math.floor(rnd() * o.length)]; if (v === g[d][p.id]) continue; undo.push([d, p.id, g[d][p.id]]); g[d][p.id] = v; }
        else if (m < 0.75) { // swap two people's shifts on the same day
          qj = Math.floor(rnd() * P.length); const q = P[qj]; if (q === p || locked(c, d, q.id)) continue;
          const a = g[d][p.id], b = g[d][q.id]; if (a === b || !opt(p).includes(b) || !opt(q).includes(a)) continue;
          undo.push([d, p.id, a], [d, q.id, b]); g[d][p.id] = b; g[d][q.id] = a;
        } else { // swap two days of the same person in the same week (keeps the days worked)
          dj = di - di % 7 + Math.floor(rnd() * 7); const e = ds[dj]; if (!e || dj === di || locked(c, e, p.id) || g[d][p.id] === g[e][p.id]) continue;
          undo.push([d, p.id, g[d][p.id]], [e, p.id, g[e][p.id]]); const tmp = g[d][p.id]; g[d][p.id] = g[e][p.id]; g[e][p.id] = tmp;
        }
        const nd1 = dayScore(c, g, ds, di), nd2 = dj !== di ? dayScore(c, g, ds, dj) : 0, np1 = personScore(c, g, ds, pi), np2 = qj !== pi ? personScore(c, g, ds, qj) : 0;
        const nx = cur - dS[di] + nd1 - (dj !== di ? dS[dj] - nd2 : 0) - pS[pi] + np1 - (qj !== pi ? pS[qj] - np2 : 0);
        if (nx <= cur || rnd() < Math.exp((cur - nx) / T)) { cur = nx; dS[di] = nd1; if (dj !== di) dS[dj] = nd2; pS[pi] = np1; if (qj !== pi) pS[qj] = np2; }
        else undo.reverse().forEach(([a, b, v]) => { g[a][b] = v; });
      }
      if (cur < bestS) { bestS = cur; best = g; }
    }
    const grid = Object.assign({}, c.grid); ds.forEach(d => { grid[d] = Object.assign({}, c.grid[d] || {}, best ? best[d] : {}); });
    return { grid, score: bestS };
  }

  /* ---- Paste from Excel: the by-shift layout (dates across, Day / Evening / Night / Flex / Off / PTO down) ---- */
  const ROWS = [[/^day/i, 'D'], [/^even/i, 'E'], [/^night/i, 'N'], [/^(flex|float)/i, 'F'], [/^off|^weekend/i, 'off'], [/^pto|^comp/i, 'PTO'], [/^vac|^leave|^time off/i, 'VAC'], [/^sick/i, 'SICK']];
  function parseDate(s, year) {
    let m = /(\d{1,2})[\s-]+([A-Za-z]{3})/.exec(s) || null, day, mon;
    if (m) { day = +m[1]; mon = MON.findIndex(x => x.toLowerCase() === m[2].toLowerCase()); }
    else if ((m = /([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})/.exec(s))) { day = +m[2]; mon = MON.findIndex(x => x.toLowerCase() === m[1].slice(0, 3).toLowerCase()); }
    if (!m || mon < 0 || !(day >= 1 && day <= 31)) return null;
    return { mon, day, y: year };
  }
  // Returns { names: [...], days: { iso: { label } }, cells: { iso: { name: code } } }
  function parsePaste(text, year) {
    const out = { names: [], days: {}, cells: {} }; let cols = null, prev = null;
    const names = new Set();
    String(text || '').split(/\r?\n/).forEach(line => {
      const cells = line.split('\t');
      const ds = cells.map(x => parseDate(x, year));
      if (ds.filter(Boolean).length >= 2) { // a row of dates
        cols = ds.map(x => { if (!x) return null; if (prev && x.mon < prev.mon - 6) year++; prev = x; return x.y = year, iso(Date.UTC(x.y, x.mon, x.day)); });
        return;
      }
      if (!cols) return;
      const head = (cells[0] || '').trim(), row = ROWS.find(r => r[0].test(head));
      if (!row) { // a label row ("Rehearsal night", "NYE SHOW 23:25") under the dates
        if (!head) cells.forEach((x, i) => { const d = cols[i], v = (x || '').trim(); if (d && v) out.days[d] = Object.assign(out.days[d] || {}, { label: v }); });
        return;
      }
      cells.forEach((x, i) => {
        const d = cols[i]; if (!d || !i) return;
        String(x || '').split(/[,/&+]| and /).map(n => n.trim()).filter(n => n && /[a-z]/i.test(n) && !/^[—–-]+$/.test(n)).forEach(n => {
          n = n.replace(/\s+/g, ' '); names.add(n); out.cells[d] = out.cells[d] || {}; out.cells[d][n] = row[1];
        });
      });
    });
    out.names = [...names];
    return out;
  }
  // Copy for Excel: the same by-shift layout, one block per week
  function toTSV(c, today) {
    c = norm(c); const ds = dates(c, today), P = c.people, rows = [];
    const nm = (d, code) => P.filter(p => at(c, c.grid, d, p.id) === code).map(p => p.name).join(', ');
    for (let w = 0; w * 7 < ds.length; w++) {
      const wk = ds.slice(w * 7, w * 7 + 7);
      rows.push([''].concat(wk.map(label)));
      rows.push([''].concat(wk.map(d => (c.days[d] || {}).label || '')));
      c.shifts.forEach(s => rows.push([s.name + (s.time ? ' ' + s.time : '')].concat(wk.map(d => need(c, d, s.code) || nm(d, s.code) ? nm(d, s.code) : '—'))));
      [['Flex', 'F'], ['Weekend', 'off'], ['Comp day', 'PTO'], ['Vacation', 'VAC'], ['Sick', 'SICK']].forEach(([n, code]) => rows.push([n].concat(wk.map(d => nm(d, code)))));
      if (wk.some(d => (c.days[d] || {}).note)) rows.push(['Notes'].concat(wk.map(d => (c.days[d] || {}).note || '')));
      rows.push([]);
    }
    return rows.map(r => r.join('\t')).join('\n');
  }

  // Days owed before `from`: every full week from when the roster starts (or they joined) up to it, extra days minus short weeks
  function owedBefore(c, p, from) {
    const key = p.id + '|' + from; c._owed = c._owed || {}; if (key in c._owed) return c._owed[key];
    const want = daysFor(c, p), all = Object.keys(c.grid).filter(d => d < from && /^\d{4}-\d\d-\d\d$/.test(d)).sort();
    let owed = 0;
    if (all.length) for (let w = toWeekStart(c, all[0]); w < from; w = addDays(w, 7)) {
      if (addDays(w, 6) >= from || (p.since && w < p.since)) continue;
      let n = 0; for (let i = 0; i < 7; i++) if (WORK(at(c, c.grid, addDays(w, i), p.id))) n++;
      if (n > want && !c.ok['extra|' + w + '|' + p.id]) owed += n - want; else if (n < want && owed >= want - n) owed -= want - n;
    }
    return (c._owed[key] = owed);
  }
  // Each person: days owed up to `upTo`, and comp days taken in each month { pid: { owed, comp: { 'YYYY-MM': n } } }
  function balances(c, upTo) {
    c = norm(c); const out = {}, end = addDays(toWeekStart(c, addDays(upTo, 1)), 0);
    c.people.forEach(p => {
      const comp = {}; Object.keys(c.grid).forEach(d => { if (c.grid[d][p.id] === 'PTO') { const m = d.slice(0, 7); comp[m] = (comp[m] || 0) + 1; } });
      out[p.id] = { owed: c.rules.comp === false ? 0 : owedBefore(c, p, end), comp };
    });
    return out;
  }
  // Put the normal week on these days: every cell that isn't yours (and isn't a comp day or vacation) gets the pattern
  function applyPattern(c, ds) {
    c = norm(JSON.parse(JSON.stringify(c)));
    ds.forEach(d => { c.grid[d] = Object.assign({}, c.grid[d] || {}); c.people.forEach(p => { const pw = ((c.pattern || {})[p.id] || [])[weekday(d)]; if (pw && !locked(c, d, p.id)) c.grid[d][p.id] = pw; }); });
    return c;
  }
  // What a calendar shows: first names, unless two people share one (then the full name)
  function shortNames(c) {
    const out = {}, first = p => (p.name || '').trim().split(/\s+/)[0] || '?', n = {};
    c.people.forEach(p => { n[first(p).toLowerCase()] = (n[first(p).toLowerCase()] || 0) + 1; });
    c.people.forEach(p => { out[p.id] = n[first(p).toLowerCase()] > 1 ? p.name : first(p); });
    return out;
  }
  const api = { isFinal, shortNames, balances, owedBefore, applyPattern, RULES, CODES, AWAY, months, monthEnd, datesBetween, toWeekStart, WORK, defaults, norm, start, dates, need, at, locked, lvl, label, weekday, addDays, score, check, solve, parsePaste, toTSV, WD, MON };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyShifts = api;
})(typeof window !== 'undefined' ? window : globalThis);
