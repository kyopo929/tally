// The Android app's background check gets the same reminders, with the same ids, as the app schedules itself
'use strict';
const assert = require('assert');
const { upcoming, lnId } = require('../api/_reminders');
const now = Date.UTC(2026, 11, 10, 4, 0); // 8:00 in Dubai
const rows = [
  { id: 'a', title: 'meeting with [[Tim]]', type: 'event', due: '2026-12-10', time: '09:30', reminder: '2026-12-10T09:25' },
  { id: 'b', title: 'Call bank', due: '2026-12-10', time: '15:00' },
  { id: 'c', title: 'Already rang', due: '2026-12-10', time: '16:00', remindedFor: '2026-12-10T16:00' },
  { id: 'd', title: 'Earlier today', due: '2026-12-10', time: '07:00' },
  { id: 'e', title: 'Too far', due: '2027-02-01', time: '09:00' }
];
const list = upcoming(rows, { autoRemind: true }, 'Asia/Dubai', now);
assert.deepStrictEqual(list.map(x => x.task), ['a', 'b']);
assert.strictEqual(list[0].id, lnId('a|2026-12-10T09:25'));
assert.strictEqual(list[0].at, Date.UTC(2026, 11, 10, 5, 25));
assert.strictEqual(list[0].title, 'meeting with Tim');
assert.strictEqual(list[0].other, true);
assert.strictEqual(list[1].body, 'Today, Dec 10, 2026, 3pm');
assert.strictEqual(upcoming(rows, { autoRemind: false }, 'Asia/Dubai', now).length, 1);
console.log('upcoming tests passed');
