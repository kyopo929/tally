// node tests/vacation.test.js — checks Vacation: Mon–Fri counting, monthly days earned, balances (made-up people).
'use strict';
const assert = require('assert');
const V = require('../src/vacation.js');
let n = 0;
const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL: ' + name); throw e; } };
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.011, a + ' ≠ ' + b);

ok('Mon–Fri days, 5 a week', () => {
  assert.strictEqual(V.workdays('2026-11-23', '2026-12-06'), 10); // Mon to the Sunday two weeks later
  assert.strictEqual(V.workdays('2026-12-12', '2026-12-13'), 0); // a weekend
  assert.strictEqual(V.workdays('2026-12-14', ''), 1); // one day
  assert.strictEqual(V.workdays('2026-12-14', '2026-12-10'), 1); // to before from: just the first day
});
ok('typed-in days win over the count', () => {
  assert.strictEqual(V.leaveDays({ from: '2026-01-05', to: '2026-01-09' }), 5);
  assert.strictEqual(V.leaveDays({ from: '2026-01-05', to: '2026-01-05', days: 15 }), 15);
  assert.strictEqual(V.leaveDays({ from: '2026-01-05', to: '2026-01-09', days: '' }), 5);
});
ok('days are added monthly on the anniversary day', () => {
  assert.deepStrictEqual(V.accrualDates('2026-09-07', '2026-12-14'), ['2026-10-07', '2026-11-07', '2026-12-07']);
  assert.deepStrictEqual(V.accrualDates('2026-01-31', '2026-04-30'), ['2026-02-28', '2026-03-31', '2026-04-30']);
  assert.deepStrictEqual(V.accrualDates('2026-12-14', '2026-12-14'), []);
});
ok('someone new starts at 0 and earns 22 a year', () => {
  const p = { hired: '2026-09-07', open: { d: '2026-09-07', bal: 0 } };
  near(V.balanceOn(p, '2026-12-14'), 5.5);
  near(V.balanceOn(p, '2027-09-07'), 22);
});
ok('carried from the sheet, minus vacations', () => {
  const p = { hired: '2018-03-10', open: { d: '2026-11-27', bal: 40.5 }, leaves: [{ from: '2027-01-04', to: '2027-01-15' }] };
  near(V.balanceOn(p, '2026-12-14'), 40.5);
  near(V.balanceOn(p, '2026-12-27'), 40.5 + 22 / 12);
  near(V.balanceOn(p, '2027-01-27'), 40.5 + 44 / 12 - 10);
  assert.strictEqual(V.booked(p, '2026-12-14'), 10);
  assert.strictEqual(V.booked(p, '2027-01-04'), 0);
});
ok('a vacation comes off on its first day; nothing counts after they left', () => {
  const p = { open: { d: '2026-01-01', bal: 10 }, leaves: [{ from: '2026-01-05', to: '2026-01-06' }], left: '2026-01-20' };
  near(V.balanceOn(p, '2026-01-04'), 10); near(V.balanceOn(p, '2026-01-05'), 8);
  near(V.balanceOn(p, '2026-06-01'), 8); // left before the Feb 1 day was earned
  const L = V.ledger(p, '2026-01-05'); assert.deepStrictEqual(L.map(r => r.kind), ['open', 'leave']);
});
ok('an old sheet that stopped is flagged until checked', () => {
  const p = { open: { d: '2023-12-01', bal: 12.5 }, hist: [['2023-12-01', 1.83, '', '', 12.5, '']] };
  assert.ok(!V.stale({ open: { d: '2023-12-01', bal: 0 } }, '2026-12-14')); // added in Tally, no old sheet
  assert.ok(V.stale(p, '2026-12-14')); assert.ok(!V.stale(Object.assign({ checked: true }, p), '2026-12-14'));
  assert.ok(!V.stale({ open: { d: '2026-12-01', bal: 1 }, hist: p.hist }, '2026-12-14'));
  near(V.balanceOn(p, '2026-12-14'), 12.5 + 36 * 22 / 12);
});
ok('time worked here', () => {
  assert.strictEqual(V.service('2018-03-10', '2026-12-14'), '8 years, 9 months');
  assert.strictEqual(V.service('2026-09-20', '2026-12-14'), '2 months, 24 days');
});
ok('import file', () => {
  const ps = V.parseImport({ people: [{ name: ' Ana ', hired: '2020-02-01', open: { d: '2026-12-01', bal: 12.345 }, hist: [['2026-12-01', 1.83, '', '', 12.35, '']] }, { hired: 'x' }] });
  assert.strictEqual(ps.length, 1); assert.strictEqual(ps[0].title, 'Ana'); assert.strictEqual(ps[0].open.bal, 12.35); assert.strictEqual(ps[0].rate, 22);
  assert.throws(() => V.parseImport({}));
});
ok('days shown short', () => { assert.strictEqual(V.fmtDays(5), '5'); assert.strictEqual(V.fmtDays(31.4567), '31.46'); assert.strictEqual(V.fmtDays(5.5), '5.5'); });
console.log('vacation: ' + n + ' passed');
