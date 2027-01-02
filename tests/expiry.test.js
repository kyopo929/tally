// Finding expiry dates in the text of cards and documents (all made up). Run: node tests/expiry.test.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '../src/app.js'), 'utf8'), a = src.indexOf('  const MONS = {'), b = src.indexOf('  const KINDS = [[');
assert(a > 0 && b > a);
const lib = new Function('D', src.slice(a, b) + '\nreturn { expiryDatesIn, carExpiry, carDatesLoose, isCarCard };')(require('../src/parser.js')), find = lib.expiryDatesIn;
const cases = [
  ['Validity : 21-Dec-2026 To 20-Dec-2027', '2027-12-20'],
  // PDF text in another order than on the page: the second date starts past the 70th character, or is split by it
  ['Card No Validity : 1ABC-22D2-E3E3-4FGH SAMPLE NAME ACME (BRANCH) : 21-Dec-2026 To 20-Dec-2027 CAT A Plan', '2027-12-20'],
  ['Validity : 1ABC-22D2-E3E3-4FGH SAMPLE PERSON NAME ACME (BRANCH) : 21-Dec-2026 To 20-Dec-2027', '2027-12-20'],
  ['Validity: 21/12/2026 to 20/12/2027', '2027-12-20'], ['Validity 21 Dec 2026 - 20 Dec 2027', '2027-12-20'], ['Validity 21-Dec-2026 To20-Dec-2027', '2027-12-20'],
  ['Issue Date Expiry Date\n01/02/2025 31/01/2028', '2028-01-31'], ['Expiry date: 05/03/2027', '2027-03-05'], ['Valid until Mar 5, 2027', '2027-03-05'],
  ['Validity of this card is shown on the back', undefined]
];
for (const [t, want] of cases) assert.strictEqual(find(t, true)[0], want, t);
// Mulkiyas: the expiry date, never the insurance or registration date beside it
const cars = [
  ['Vehicle License\nExp. Date | 16-06-2027 01-07-2018 | Reg. Date\nIns. Exp. 16-07-2027', '2027-06-16'],
  ['Vehicle License\nExp. Date 29/10/2027 30/10/2026\nIns. Exp. 29/11/2027', '2027-10-29'],
  ['Vehicle License\nExp. Date et |\nIns. Exp. 29/11/2027', null], // unreadable: not the insurance date
  ['Vehicle License\nExp Date [29/20/3627 [os Reg. Date] 30/10/2026', null], // nor the registration date
  ['Vehicle License\nIns. Exp. Date 29/11/2027', null], ['Vehicle License\nExpiry Date 01/02/2026 02/02/2025', '2026-02-01']
];
for (const [t, want] of cars) { assert(lib.isCarCard(t)); assert.strictEqual(lib.carExpiry(t, '2027-01-02'), want, t); }
const loose = t => { const f = lib.carDatesLoose(t); return f && [f.exp, f.reg, f.sure]; };
assert.deepStrictEqual(loose('Exp.Dae | 29102027 | 30102026 Reg Dae\nins. Exp. | 29112027'), ['2027-10-29', '2026-10-30', true]);
assert.deepStrictEqual(loose('Exp. Date I 1403-2027 | |'), ['2027-03-14', null, false]);
assert.deepStrictEqual(loose('Exp Date 29/10/2029 30/10/2026'), ['2029-10-29', '2026-10-30', true]);
assert.deepStrictEqual(loose('Exp Date 29/10/2028 30/10/2026'), ['2028-10-29', '2026-10-30', false]); // a misread year
assert.strictEqual(loose('Ins. Exp. Date 29/11/2027'), null);
console.log('all ' + cases.length + ' expiry dates found');
