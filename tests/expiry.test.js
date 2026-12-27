// Finding expiry dates in the text of cards and documents (all made up). Run: node tests/expiry.test.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '../src/app.js'), 'utf8'), a = src.indexOf('  const MONS = {'), b = src.indexOf('  const KINDS = [[');
assert(a > 0 && b > a);
const find = new Function('D', src.slice(a, b) + '\nreturn expiryDatesIn;')(require('../src/parser.js'));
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
console.log('all ' + cases.length + ' expiry dates found');
