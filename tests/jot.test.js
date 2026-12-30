// node tests/jot.test.js — checks how a sticky note from Jot (jot-app/) is split into tasks.
'use strict';
const assert = require('assert');
const J = require('../jot-app/www/split.js');
let n = 0;
const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL: ' + name); throw e; } };

ok('one line is one task', () => assert.deepStrictEqual(J.toTasks('call Bob friday 3pm\n', false), [{ title: 'call Bob friday 3pm', notes: '' }]));
ok('one task: the rest is its notes, as written', () => assert.deepStrictEqual(J.toTasks('\n- pump\n  - gasket\n\nask Bob', false), [{ title: 'pump', notes: '- gasket\n\nask Bob' }]));
ok('one per line: bullets, boxes and numbers go, blank lines too', () => assert.deepStrictEqual(J.toTasks('- a\r\n* b\n\n[ ] c\n- [x] d\n1. e\n\u2022 f', true).map(t => t.title), ['a', 'b', 'c', 'd', 'e', 'f']));
ok('things that only look like bullets stay', () => assert.deepStrictEqual(J.toTasks('-5 degrees\n3.5 mm bolts\n2 pumps\n*important*', true).map(t => t.title), ['-5 degrees', '3.5 mm bolts', '2 pumps', '*important*']));
ok('a very long line keeps all its words', () => {
  const l = 'word '.repeat(100).trim(), t = J.toTasks(l + '\nmore', false)[0];
  assert.ok(t.title.length <= 121 && t.title.endsWith('\u2026')); assert.strictEqual(t.notes, l + '\nmore');
});
ok('nothing in, nothing out', () => { assert.deepStrictEqual(J.toTasks(' \n - \n', true), []); assert.deepStrictEqual(J.toTasks('', false), []); });
console.log('jot: ' + n + ' checks passed');
