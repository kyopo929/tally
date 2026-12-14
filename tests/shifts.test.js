// node tests/shifts.test.js — checks the Shifts roster: rules, Fill in, paste from Excel.
'use strict';
const assert = require('assert');
const S = require('../src/shifts.js');
let n = 0;
const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL: ' + name); throw e; } };

// A crew of five over three weeks with rehearsal nights (made-up names)
function crew() {
  const c = S.norm({ from: '2026-12-13', weeks: 3, view: 'week', rules: { rest: 'must', ne: 'must' } });
  c.people = [
    { id: 'a', name: 'Ana', can: { D: 2 }, off: [6, 0], keepOff: true },
    { id: 'b', name: 'Ben', can: { D: 1, N: 1, F: 2 }, off: [] },
    { id: 'j', name: 'Jo', can: { D: 1, N: 1, F: 2 }, off: [] },
    { id: 's', name: 'Sam', can: { E: 2 }, off: [5, 6], keepOff: true },
    { id: 'd', name: 'Dee', can: { N: 2, E: 1, F: 1 }, off: [0, 1], keepOff: true },
  ];
  [15, 16, 17, 19, 20, 21, 22, 23, 24, 26, 27, 28, 29, 30].forEach(x => { c.days['2026-12-' + x] = { label: 'Rehearsal night', N: 1 }; });
  const set = (d, pid, v) => { c.grid[d] = c.grid[d] || {}; c.grid[d][pid] = v; c.lock[d] = c.lock[d] || {}; c.lock[d][pid] = true; };
  // the week already under way
  ['a', 'b', 'd'].forEach(p => set('2026-12-13', p, 'off')); set('2026-12-13', 'j', 'D'); set('2026-12-13', 's', 'E');
  ['b', 'd'].forEach(p => set('2026-12-14', p, 'off')); set('2026-12-14', 'a', 'D'); set('2026-12-14', 'j', 'F'); set('2026-12-14', 's', 'E');
  set('2026-12-15', 'd', 'PTO'); set('2026-12-17', 's', 'PTO'); set('2026-12-25', 'a', 'PTO');
  ['b', 'j', 's', 'd'].forEach(p => set('2026-12-31', p, 'E'));
  return c;
}

ok('dates start on the week’s first day', () => {
  const c = S.norm({ from: '2026-12-16', weeks: 2, view: 'week' });
  const ds = S.dates(c); assert.strictEqual(ds[0], '2026-12-13'); assert.strictEqual(ds.length, 14);
  assert.strictEqual(S.label('2026-12-15'), 'Tue 15 Dec');
});
ok('an empty roster lists the gaps', () => {
  const c = crew(); const iss = S.check(c);
  assert.ok(iss.some(x => x.kind === 'cover' && /Tue 15 Dec: Night not covered/.test(x.msg)));
  assert.ok(iss.some(x => x.kind === 'week'));
});
ok('Fill in: every shift covered, 5 days a week, rules kept, your cells untouched', () => {
  const c = crew(); const r = S.solve(c, { seed: 7 }); c.grid = r.grid;
  const iss = S.check(c).filter(x => x.hard && !x.allowed);
  assert.deepStrictEqual(iss, [], JSON.stringify(iss.filter(x => x.hard), null, 1));
  assert.strictEqual(c.grid['2026-12-15'].d, 'PTO'); assert.strictEqual(c.grid['2026-12-13'].j, 'D'); assert.strictEqual(c.grid['2026-12-31'].b, 'E');
  // first choices win: Ana on days, Sam on evenings, Dee on nights when Sam has the evening
  const ds = S.dates(c);
  ds.slice(2).forEach(d => {
    const v = p => S.at(c, c.grid, d, p), wd = S.weekday(d);
    if (![0, 6].includes(wd) && v('a') !== 'PTO') assert.strictEqual(v('a'), 'D', d);
    if (![5, 6].includes(wd) && v('s') !== 'PTO') assert.strictEqual(v('s'), 'E', d);
    assert.ok(['off', 'D', 'PTO'].includes(v('a')));
  });
});
ok('one shift in between is enough: a night then an evening is fine; an evening then a day is a note by default', () => {
  const d = S.norm({}); assert.strictEqual(d.rules.rest, 'try');
  const c = crew(); c.grid = S.solve(c, { seed: 3 }).grid;
  c.grid['2026-12-16'].d = 'N'; c.grid['2026-12-17'].d = 'E';
  assert.ok(!S.check(c).some(x => x.pid === 'd' && x.d === '2026-12-16' && x.kind === 'rest'));
  c.grid['2026-12-22'].b = 'E'; c.grid['2026-12-23'].b = 'D';
  assert.ok(S.check(c).some(x => x.kind === 'rest' && x.pid === 'b' && x.hard)); // crew() sets rest to Must
  c.rules.rest = 'try'; assert.ok(S.check(c).some(x => x.kind === 'rest' && x.pid === 'b' && !x.hard));
  c.rules.rest = 'off'; assert.ok(!S.check(c).some(x => x.kind === 'rest' && x.pid === 'b'));
});
ok('allow one exception: it stops counting, the rest of the rule still applies', () => {
  const c = crew(); c.grid = S.solve(c, { seed: 3 }).grid;
  c.grid['2026-12-15'].b = 'E'; c.grid['2026-12-16'].b = 'D'; c.grid['2026-12-22'].b = 'E'; c.grid['2026-12-23'].b = 'D';
  const iss = S.check(c).filter(x => x.kind === 'rest' && x.pid === 'b'), one = iss.find(x => x.d === '2026-12-15');
  c.ok[one.key] = true;
  const after = S.check(c).filter(x => x.kind === 'rest' && x.pid === 'b');
  assert.ok(after.find(x => x.d === '2026-12-15').allowed); assert.ok(!after.find(x => x.d === '2026-12-22').allowed);
  assert.ok(S.score(S.norm(c), c.grid, S.dates(c)) < S.score(S.norm(Object.assign({}, c, { ok: {} })), c.grid, S.dates(c)));
});
ok('days a week as a preference: Fill in may go over or under, shown as a note', () => {
  const c = crew(); c.rules.week = 'try'; c.people.forEach(p => { p.days = 6; });
  c.grid = S.solve(c, { seed: 5, iters: 20000, tries: 2 }).grid;
  const iss = S.check(c);
  assert.ok(!iss.some(x => x.kind === 'week' && x.hard));
});
ok('paste from Excel (by-shift layout)', () => {
  const t = ['\tSun 27 Dec\tMon 28 Dec\tTue 29 Dec\tWed 30 Dec\tThu 31 Dec\tFri 01 Jan\tSat 02 Jan',
    '\tRehearsal night\tRehearsal night\t\t\tNYE SHOW 23:25\t\t',
    'Day 05:00–14:00\tBen\tAna\tAna\tAna\tAna\tAna\tBen',
    'Evening 15:00–23:00\tSam\tSam\tSam\tSam\tBen, Jo, Sam, Dee\tDee\tDee',
    'Night 23:00–05:00\tJo\tJo\tDee\tDee\t—\t—\t—',
    'Flex\t\tBen\tJo\tJo\t\tBen\t'].join('\n');
  const p = S.parsePaste(t, 2026);
  assert.deepStrictEqual(p.names.sort(), ['Ana', 'Ben', 'Dee', 'Jo', 'Sam']);
  assert.strictEqual(p.cells['2027-01-01'].Dee, 'E');
  assert.strictEqual(p.cells['2026-12-31'].Jo, 'E');
  assert.strictEqual(p.cells['2026-12-29'].Dee, 'N');
  assert.strictEqual(p.days['2026-12-27'].label, 'Rehearsal night');
});
ok('copy for Excel has a block per week', () => {
  const c = crew(); c.grid = S.solve(c, { seed: 2, iters: 5000, tries: 1 }).grid;
  const t = S.toTSV(c); assert.ok(t.startsWith('\tSun 13 Dec'));
  assert.strictEqual(t.split('\n').filter(l => l.startsWith('Day 05:00–14:00')).length, 3);
});
ok('time off: every day in the range is PTO, and taking it out frees the days', () => {
  const c = crew(); c.people[1].away = [{ from: '2026-12-20', to: '2026-12-22', note: 'Vacation' }];
  let n2 = S.norm(c);
  ['2026-12-20', '2026-12-21', '2026-12-22'].forEach(d => { assert.strictEqual(S.at(n2, n2.grid, d, 'b'), 'VAC'); assert.ok(S.locked(n2, d, 'b')); });
  const r = S.solve(n2, { seed: 4, iters: 20000, tries: 2 }); assert.strictEqual(r.grid['2026-12-21'].b, 'VAC');
  const a2 = S.norm(Object.assign(crew(), {})); a2.people[0].away = [{ from: '2026-12-24', to: '2026-12-27' }]; const a3 = S.norm(a2);
  assert.strictEqual(S.at(a3, a3.grid, '2026-12-25', 'a'), 'VAC'); assert.notStrictEqual(S.at(a3, a3.grid, '2026-12-26', 'a'), 'VAC'); // Sat is Ana's day off
  n2.people[1].away = []; n2 = S.norm(n2);
  assert.ok(!S.locked(n2, '2026-12-21', 'b')); assert.notStrictEqual(S.at(n2, n2.grid, '2026-12-21', 'b'), 'VAC');
});
ok('month views: whole weeks around the month(s)', () => {
  const c = S.norm({ from: '2026-12-14' }); const ds = S.dates(c);
  assert.strictEqual(c.view, 'month'); assert.strictEqual(ds[0], '2026-11-29'); assert.strictEqual(ds[ds.length - 1], '2027-01-02'); assert.strictEqual(ds.length % 7, 0);
  const t = S.norm({ from: '2026-12-14', view: '3m' }); const d3 = S.dates(t);
  assert.deepStrictEqual(S.months(t), ['2026-12', '2027-01', '2027-02']); assert.strictEqual(d3[d3.length - 1], '2027-03-06');
  assert.deepStrictEqual(S.datesBetween(c, '2026-12-15', '2026-12-20').length, 14);
});
ok('normal week: Fill in sticks to it, apply puts it on the days that aren’t yours', () => {
  const c = crew(); c.days = {}; // no nights
  c.pattern = { a: ['off', 'D', 'D', 'D', 'D', 'D', 'off'], s: ['E', 'E', 'E', 'E', 'E', 'off', 'off'], d: ['off', 'off', 'F', 'F', 'F', 'E', 'E'], b: ['D', 'off', 'off', 'F', 'F', 'F', 'D'], j: ['off', 'off', 'F', 'F', 'F', 'D', 'D'] };
  const r = S.solve(c, { seed: 9, iters: 30000, tries: 2 }); c.grid = r.grid;
  assert.strictEqual(c.grid['2026-12-22'].d, 'F'); assert.strictEqual(c.grid['2026-12-26'].d, 'E'); assert.strictEqual(c.grid['2026-12-20'].b, 'D');
  const a = S.applyPattern(Object.assign(crew(), { pattern: c.pattern }), S.dates(c));
  assert.strictEqual(a.grid['2026-12-21'].b, 'off'); assert.strictEqual(a.grid['2026-12-15'].d, 'PTO'); // comp day kept
});
ok('a 6th day is owed back; a later short week takes it; comp days: 1 a month', () => {
  const c = crew(); const sol = S.solve(c, { seed: 3 }); c.grid = sol.grid;
  c.grid['2026-12-26'].a = 'D'; c.lock['2026-12-26'] = Object.assign({}, c.lock['2026-12-26'], { a: true });
  let iss = S.check(c).filter(x => x.pid === 'a' && x.kind === 'extra'); assert.strictEqual(iss.length, 1); assert.ok(!iss[0].hard);
  assert.strictEqual(S.balances(c, '2027-01-02').a.owed, 1);
  c.grid['2026-12-29'].a = 'off'; c.lock['2026-12-29'] = Object.assign({}, c.lock['2026-12-29'], { a: true });
  iss = S.check(c).filter(x => x.pid === 'a');
  assert.ok(iss.some(x => x.kind === 'owedoff' && !x.hard)); assert.ok(!iss.some(x => x.kind === 'week'));
  assert.strictEqual(S.balances(c, '2027-01-02').a.owed, 0);
  assert.strictEqual(S.balances(c, '2027-01-02').a.comp['2026-12'], 1);
  c.grid['2026-12-30'].a = 'PTO'; c.lock['2026-12-30'] = Object.assign({}, c.lock['2026-12-30'], { a: true }); c.grid['2026-12-29'].a = 'D';
  assert.ok(S.check(c).some(x => x.pid === 'a' && x.kind === 'comp' && !x.hard));
  c.rules.comp = false; c.grid['2026-12-30'].a = 'D'; assert.ok(S.check(c).some(x => x.pid === 'a' && x.kind === 'week' && x.hard));
});
ok('a new person goes on their first-choice shift, even when it’s already covered', () => {
  const c = crew(); c.days = {}; c.people.push({ id: 'n', name: 'Nia', can: { D: 2, F: 1 }, off: [5, 6] });
  c.grid = S.solve(c, { seed: 6, iters: 30000, tries: 2 }).grid;
  const ds = S.dates(c).filter(d => ![5, 6].includes(S.weekday(d)));
  const onDay = ds.filter(d => c.grid[d].n === 'D').length;
  assert.ok(onDay >= ds.length - 2, 'Nia on Day ' + onDay + ' of ' + ds.length);
});
console.log('shifts: ' + n + ' passed');

// Final days: Fill in leaves them exactly as they are, even unlocked cells; the vacation list doesn't touch them
{
  const SH = require('../src/shifts.js');
  const c = SH.norm({ people: [{ id: 'a', name: 'A', can: { D: 2 }, off: [5, 6] }, { id: 'b', name: 'B', can: { E: 2 }, off: [0, 1] }], view: 'week', from: '2027-01-03', weeks: 2 });
  c.grid['2027-01-04'] = { a: 'off', b: 'D' }; c.final['2027-01-04'] = true;
  const r = SH.solve(c, { seed: 1, iters: 3000, tries: 1 });
  if (r.grid['2027-01-04'].a !== 'off' || r.grid['2027-01-04'].b !== 'D') throw new Error('final day changed by Fill in');
  c.people[0].away = [{ from: '2027-01-04', to: '2027-01-05' }];
  const n = SH.norm(c);
  if (n.grid['2027-01-04'].a !== 'off') throw new Error('vacation list changed a final day');
  if (n.grid['2027-01-05'].a !== 'VAC') throw new Error('vacation should still go on days that are not final');
  console.log('ok final days');
}
