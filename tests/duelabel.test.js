// Dates in the app always show the month, day and year
const assert = require('assert');
const P = require('../src/parser.js');
const now = new Date(2026, 11, 23, 12);
[['2026-12-22', 'Yesterday, Dec 22, 2026'], ['2026-12-23', 'Today, Dec 23, 2026'], ['2026-12-24', 'Tomorrow, Dec 24, 2026'], ['2026-12-28', 'Mon, Dec 28, 2026'], ['2027-01-05', 'Tue, Jan 5, 2027'], ['', '']]
  .forEach(([iso, want]) => assert.strictEqual(P.dueLabel(iso, now), want));
assert.strictEqual(P.reminderLabel('2026-12-29T06:00', now), 'Tue, Dec 29, 2026 6am');
console.log('dates show month, day and year');
