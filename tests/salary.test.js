// node tests/salary.test.js — checks salary history: pay on a given day, pay periods with a change in the middle, raises.
'use strict';
const assert = require('assert');
const S = require('../src/salary.js');
let n = 0;
const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL: ' + name); throw e; } };
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.011, a + ' vs ' + b);

ok('no history: the roster amount, as before', () => {
  const r = { usd: 42506.81, housing: 0 };
  assert.strictEqual(S.payFor(r, '2026-11-08', '2026-11-21', 3.67, '2w').amount, Math.round(42506.81 * 3.67 / 26 * 100) / 100);
  assert.strictEqual(S.payFor(r, '2026-11-01', '2026-11-30', 3.67, 'mo').amount, Math.round(42506.81 * 3.67 / 12 * 100) / 100);
});
const p = { usd: 99, hist: [
  { date: '2023-02-20', kind: 'start', usd: 26000, housing: 0 },
  { date: '2024-07-12', kind: 'raise', usd: 36000, housing: 0 },
  { date: '2026-11-15', kind: 'raise', usd: 39000, housing: 6500 },
] };
ok('salary on a day', () => {
  assert.strictEqual(S.at(p, '2023-01-01').on, false); // not started
  assert.strictEqual(S.at(p, '2023-02-20').usd, 26000);
  assert.strictEqual(S.at(p, '2024-07-11').usd, 26000);
  assert.strictEqual(S.at(p, '2024-07-12').usd, 36000);
  assert.strictEqual(S.at(p, '2027-01-01').housing, 6500);
});
ok('steady period: exactly yearly ÷ 26', () => {
  near(S.payFor(p, '2026-10-25', '2026-11-07', 3.67, '2w').amount, 36000 * 3.67 / 26);
  assert.strictEqual(S.payFor(p, '2026-10-25', '2026-11-07', 3.67, '2w').split, false);
});
ok('raise in the middle of a 2-week period is split by days', () => {
  const x = S.payFor(p, '2026-11-08', '2026-11-21', 3.67, '2w'); // 7 days old, 7 days new
  near(x.amount, (36000 * 7 + 45500 * 7) / 14 * 3.67 / 26);
  assert.strictEqual(x.split, true);
});
ok('month-end staff: split over the days in the month', () => {
  const m = { hist: [{ date: '', kind: 'start', usd: 12000, housing: 0 }, { date: '2026-11-21', kind: 'raise', usd: 15000, housing: 0 }] };
  near(S.payFor(m, '2026-11-01', '2026-11-30', 3.67, 'mo').amount, (12000 * 20 + 15000 * 10) / 30 * 3.67 / 12);
});
ok('starting mid-period: paid from the first day', () => {
  const s = { hist: [{ date: '2026-11-12', kind: 'start', usd: 52000, housing: 0 }] };
  near(S.payFor(s, '2026-11-08', '2026-11-21', 3.67, '2w').amount, 52000 * 10 / 14 * 3.67 / 26);
  assert.strictEqual(S.payFor(s, '2026-10-25', '2026-11-07', 3.67, '2w').off, true);
});
ok('leaving: paid through the last day, nothing after', () => {
  const l = { hist: [{ date: '2025-01-01', kind: 'start', usd: 52000, housing: 0 }, { date: '2026-11-10', kind: 'left' }] };
  near(S.payFor(l, '2026-11-08', '2026-11-21', 3.67, '2w').amount, 52000 * 3 / 14 * 3.67 / 26);
  assert.strictEqual(S.payFor(l, '2026-11-22', '2026-12-05', 3.67, '2w').off, true);
  assert.strictEqual(S.at(l, '2026-11-10').on, true); assert.strictEqual(S.at(l, '2026-11-11').on, false);
});
ok('story: raise % against the line before', () => {
  const st = S.story(p);
  assert.strictEqual(st[0].pct, null);
  near(st[1].pct * 100, (36000 / 26000 - 1) * 100);
  near(st[2].pct * 100, (45500 / 36000 - 1) * 100);
  assert.strictEqual(S.lastRaise(p, '2026-11-01').e.date, '2024-07-12');
  assert.strictEqual(S.lastRaise(p, '2026-12-01').e.date, '2026-11-15');
});
ok('time between dates', () => {
  assert.strictEqual(S.span('2024-07-12', '2026-11-30'), '2 years, 4 months');
  assert.strictEqual(S.span('2026-11-20', '2026-11-30'), '10 days');
});
ok('length of service, like the Excel list', () => {
  assert.strictEqual(S.service('2025-09-01', '2026-12-23'), '1 year, 3 months, 22 days');
  assert.strictEqual(S.service('2021-09-30', '2026-12-23'), '5 years, 2 months, 23 days');
  assert.strictEqual(S.service('2026-09-23', '2026-12-23'), '0 years, 3 months, 0 days');
  assert.strictEqual(S.service('2026-01-31', '2026-03-01'), '0 years, 1 month, 1 day');
  assert.strictEqual(S.service('2027-01-05', '2026-12-23'), '');
});
console.log(n + ' salary tests passed');
