// Packing list reader (BK Orders). Made-up numbers.
const { readPacking } = require('../src/bk/packing.js'); const assert = require('assert');
const t = (x, y, s, w, p = 1) => ({ p, x, y, s, w: w || s.length * 5 });
const head = p => [t(77, 311, 'WETCare ID', 50, p), t(213, 311, 'Item', 20, p), t(413, 311, 'Description', 55, p), t(622, 311, 'Quantity Shipped', 70, p)];
const page = [t(594, 55, 'Packing List', 120), t(620, 79, 'Date', 20), t(665, 79, 'S.O. No.', 40), t(599, 101, '6/30/2026', 36), t(672, 101, '12345', 24), t(70, 272, 'P.O. No.', 38), t(549, 272, 'Ship Date', 42), t(73, 293, '9001234', 34), t(550, 293, '9/11/2026', 38), ...head(1),
  t(165, 333, '01111', 26), t(284, 333, 'Widget, Round', 60), t(703, 333, '50', 12), t(46, 354, '2222WC', 34), t(165, 354, '40-02222', 40), t(284, 354, 'Adapter 3/8 x 1/4', 80), t(690, 354, '1,250', 24),
  t(165, 375, '90-00033', 40), t(284, 375, 'Rebuild Kit 75', 70), t(284, 400, '1 Wood crate', 50), t(284, 412, 'Dims: 74 x 74 x 39 in', 90)];
let r = readPacking(page);
assert.deepStrictEqual([r.so, r.po, r.shipped], ['12345', '9001234', '2026-09-11']);
assert.deepStrictEqual(r.rows, [{ item: '01111', client: '', desc: 'Widget, Round', qty: 50 }, { item: '40-02222', client: '2222WC', desc: 'Adapter 3/8 x 1/4', qty: 1250 }]); // no quantity, not a row; crate notes aren't items
r = readPacking([...page, ...head(2), t(165, 333, '03333', 26, 2), t(284, 333, 'Second page', 60, 2), t(703, 333, '7', 6, 2)]);
assert.strictEqual(r.rows.length, 3); assert.strictEqual(r.rows[2].qty, 7);
assert.strictEqual(readPacking([t(10, 10, 'Invoice')]), null); assert.strictEqual(readPacking([]), null);
console.log('packing ok');
