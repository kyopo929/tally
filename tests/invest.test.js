// node tests/invest.test.js — reading Schwab's Positions export and working out gain/loss (src/invest.js)
const assert = require('assert');
const IV = require('../src/invest.js');
let n = 0; const t = (name, f) => { f(); n++; };

// Made-up numbers, in the same shape as Schwab's export
const one = [
  '"Positions for account Individual ...123 as of 11:00 PM ET, 2026/12/07"',
  '',
  '"Symbol","Description","Mkt Val (Market Value)","% of Acct (% of Account)","Gain % (Gain/Loss %)","Qty (Quantity)","Price","Price Chng $ (Price Change $)","Price Chng % (Price Change %)","Day Chng $ (Day Change $)","Day Chng % (Day Change %)","Cost Basis","Gain $ (Gain/Loss $)","Ratings","Reinvest?","Reinvest Capital Gains?","Asset Type",',
  '"AAA","ALPHA CORP","$90.00","0.5%","-10%","1","90.00","-1","-1%","-$1.00","-1%","$100.00","-$10.00","A","No","N/A","Equity",',
  '"BBB","BETA BROAD ETF","$12,000.00","60%","20%","1,000","12.00","0.1","0.8%","$100.00","0.8%","$10,000.00","$2,000.00","--","No","N/A","ETFs & Closed End Funds",',
  '"CCC","GAMMA FUND","$1,050.50","5%","5%","100.5","10.4527","0","0%","$0.00","0%","$1,000.00","$50.50","--","No","N/A","ETFs & Closed End Funds",',
  '"Cash & Cash Investments","--","$25.00","0.1%","--","--","--","--","--","$0.00","0%","--","--","--","--","--","Cash and Money Market",',
  '"Positions Total","","$13,165.50","--","--","--","--","--","--","$99.00","0.8%","$11,100.00","$2,040.50","--","--","--","--",',
  ''
].join('\r\n');

t('numbers', () => {
  assert.strictEqual(IV.num('$12,345.67'), 12345.67);
  assert.strictEqual(IV.num('-$28.70'), -28.7);
  assert.strictEqual(IV.num('($5.00)'), -5);
  assert.strictEqual(IV.num('1,500'), 1500);
  assert.strictEqual(IV.num('-18.05%'), -18.05);
  assert.strictEqual(IV.num('--'), null);
  assert.strictEqual(IV.num('N/A'), null);
});
t('one account', () => {
  const r = IV.parseSchwab(one);
  assert.strictEqual(r.accounts.length, 1);
  const a = r.accounts[0];
  assert.strictEqual(a.name, 'Individual ...123');
  assert.strictEqual(a.asOf, '2026-12-07');
  assert.deepStrictEqual(a.positions.map(p => p.sym), ['AAA', 'BBB', 'CCC']);
  assert.strictEqual(a.positions[1].qty, 1000);
  assert.strictEqual(a.positions[1].cost, 10000);
  assert.strictEqual(a.positions[2].qty, 100.5);
  assert.strictEqual(a.positions[0].type, 'Equity');
  assert.strictEqual(a.cash, 25);
  assert.strictEqual(a.total, 13165.5);
});
t('not a Schwab file', () => {
  assert.strictEqual(IV.parseSchwab('Posted Date,Reference Number,Payee,Address,Amount\n12/01/2026,123,SHOP,,-5'), null);
  assert.strictEqual(IV.parseSchwab(''), null);
});
t('All-Accounts export: one table per account', () => {
  const head = '"Symbol","Description","Qty (Quantity)","Price","Mkt Val (Market Value)","Cost Basis","Asset Type"';
  const txt = ['"Positions for All-Accounts as of 09:00 PM ET, 12/05/2026"', '', '"Individual ...123"', head,
    '"AAA","ALPHA","10","5.00","$50.00","$40.00","Equity"', '"Account Total","","","","$50.00","",""', '',
    '"Custodial ...456"', head, '"BBB","BETA","2","100","$200.00","$150.00","ETFs & Closed End Funds"', '"Cash & Cash Investments","--","--","--","$10.00","--","Cash"', '"Account Total","","","","$210.00","",""'].join('\n');
  const r = IV.parseSchwab(txt);
  assert.deepStrictEqual(r.accounts.map(a => a.name), ['Individual ...123', 'Custodial ...456']);
  assert.strictEqual(r.accounts[0].asOf, '2026-12-05');
  assert.strictEqual(r.accounts[1].positions[0].sym, 'BBB');
  assert.strictEqual(r.accounts[1].cash, 10);
  assert.strictEqual(r.accounts[1].total, 210);
});
t('value with no live prices uses the CSV prices', () => {
  const a = IV.parseSchwab(one).accounts[0];
  const v = IV.value(a.positions, {}, a.cash);
  assert.ok(Math.abs(v.invested - 13140.5) < 0.01);
  assert.ok(Math.abs(v.total - 13165.5) < 0.01);
  assert.ok(Math.abs(v.gain - 2040.5) < 0.01);
  assert.ok(Math.abs(v.cost - 11100) < 0.01);
  assert.strictEqual(v.day, null);
  assert.strictEqual(v.live, false);
  assert.ok(v.rows.every(r => r.stale));
});
t('value with live prices: gain/loss and day change', () => {
  const a = IV.parseSchwab(one).accounts[0];
  const v = IV.value(a.positions, { AAA: { price: 110, prev: 100 }, BBB: { price: 11, prev: 12 } }, a.cash);
  const aaa = v.rows[0], bbb = v.rows[1], ccc = v.rows[2];
  assert.strictEqual(aaa.val, 110); assert.strictEqual(aaa.gain, 10); assert.strictEqual(aaa.gainPct, 10); assert.strictEqual(aaa.day, 10);
  assert.strictEqual(bbb.val, 11000); assert.strictEqual(bbb.gain, 1000); assert.strictEqual(bbb.day, -1000);
  assert.ok(ccc.stale && !ccc.live);
  assert.strictEqual(v.day, -990);
  assert.ok(v.live && !v.allLive);
});
t('a holding typed in by hand without cost basis', () => {
  const v = IV.value([{ sym: 'ZZZ', qty: 3, cost: null, price: null, value: null }], { ZZZ: { price: 10, prev: 10 } }, 0);
  assert.strictEqual(v.rows[0].val, 30); assert.strictEqual(v.rows[0].gain, null);
  assert.strictEqual(v.cost, 0); assert.strictEqual(v.gainPct, null);
});
t('value over time: carries a missing day forward, starts when every ticker has a price', () => {
  const D = s => Date.parse(s + 'T20:00:00Z') / 1000;
  const r = IV.series([{ sym: 'AAA', qty: 2 }, { sym: 'BBB', qty: 10 }, { sym: 'ZZZ', qty: 1 }], 5, {
    AAA: [[D('2026-01-02'), 10], [D('2026-01-05'), 11], [D('2026-01-06'), 12]],
    BBB: [[D('2026-01-05'), 1], [D('2026-01-07'), 2]]
  });
  assert.deepStrictEqual(r.missing, ['ZZZ']);
  assert.deepStrictEqual(r.points, [{ d: '2026-01-05', v: 2 * 11 + 10 + 5 }, { d: '2026-01-06', v: 24 + 10 + 5 }, { d: '2026-01-07', v: 24 + 20 + 5 }]);
  assert.deepStrictEqual(IV.series([], 0, {}).points, []);
});
t('axis ticks are round numbers', () => {
  const k = IV.ticks(101234, 117890, 4);
  assert.strictEqual(k.step, 5000); assert.deepStrictEqual(k.ticks, [100000, 105000, 110000, 115000, 120000]); assert.strictEqual(k.lo, 100000); assert.strictEqual(k.hi, 120000);
});
t('date labels sit on real boundaries and never repeat', () => {
  const L = (a, b, w) => IV.xTicks(a, b, w).map(x => x.label);
  assert.deepStrictEqual(L('2021-12-06', '2026-12-08', 1400), ['2022', '2023', '2024', '2025', '2026']);
  assert.deepStrictEqual(L('2025-12-08', '2026-12-08', 1400), ['Jan 2026', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
  assert.deepStrictEqual(L('2025-12-08', '2026-12-08', 250), ['Jan 2026', 'Apr', 'Jul', 'Oct']);
  assert.deepStrictEqual(L('2026-11-08', '2026-12-08', 1400), ['Nov 9', 'Nov 16', 'Nov 23', 'Nov 30', 'Dec 7']);
  assert.deepStrictEqual(L('2026-12-10', '2026-12-17', 1400), ['Thu 10', 'Fri 11', 'Mon 14', 'Tue 15', 'Wed 16', 'Thu 17']);
  assert.deepStrictEqual(L('2026-12-10', '2026-12-17', 250), ['Thu 10', 'Mon 14', 'Wed 16']);
  for (const [a, b] of [['2026-12-10', '2026-12-17'], ['2021-12-06', '2026-12-08'], ['2025-12-08', '2026-12-08'], ['2026-06-08', '2026-12-08'], ['2026-09-08', '2026-12-08'], ['2026-01-02', '2026-12-08'], ['2026-11-08', '2026-12-08']])
    for (const w of [300, 700, 1400]) { const ls = L(a, b, w); assert.strictEqual(new Set(ls).size, ls.length, a + ' ' + w + ': ' + ls); assert.ok(ls.length >= 1 && ls.length <= Math.max(2, Math.floor(w / 60)), a + ' ' + w + ': ' + ls); }
});
t('compare scales an index to start at the same value', () => {
  const u = d => Date.parse(d + 'T14:30:00Z') / 1000, pts = [{ d: '2026-12-01', v: 1000 }, { d: '2026-12-02', v: 1100 }, { d: '2026-12-03', v: 1050 }];
  assert.deepStrictEqual(IV.compare(pts, [[u('2026-11-30'), 50], [u('2026-12-02'), 55]]), [1000, 1100, 1100]);
  assert.deepStrictEqual(IV.compare(pts, [[u('2026-12-01'), 50]], 60), [1000, 1000, 1200]);
  assert.strictEqual(IV.compare(pts, [[u('2026-12-02'), 55]]), null);
  assert.strictEqual(IV.compare(pts, undefined), null);
});
console.log('invest: ' + n + ' passed');
