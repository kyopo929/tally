// node tests/ics.test.js — the calendar feed never shows locked or private items
'use strict';
const assert = require('assert');
const { buildIcs } = require('../api/_ics.js');

const row = data => ({ kind: 'task', data: Object.assign({ steps: [], listId: 'inbox', due: '2026-12-10', done: false }, data) });
const ics = buildIcs([
  { kind: 'meta', data: { tz: 'Asia/Dubai' } },
  row({ id: 'a', title: 'Dentist' }),
  row({ id: 'b', title: 'Secret plan', locked: true }),
  row({ id: 'c', title: 'Rent payment', type: 'payment' }),
  row({ id: 'd', title: 'Coffee', type: 'spend' }),
  row({ id: 'e', title: '안녕', type: 'kocard' }),
  row({ id: 'f', title: 'Staff insurance', type: 'ins' }),
  row({ id: 'g', title: 'Reply to Sam', type: 'msg' }),
  row({ id: 'h', title: 'My note', type: 'note' })
], { tz: 'Asia/Dubai', scope: 'all', name: 'Tally tasks' });

assert.ok(/SUMMARY:Dentist/.test(ics), 'an ordinary task is in the feed');
for (const hidden of ['Secret plan', 'Rent payment', 'Coffee', '안녕', 'Staff insurance', 'Reply to Sam', 'My note']) {
  assert.ok(!ics.includes(hidden), hidden + ' must not be in the feed');
}
console.log('ics tests passed');
