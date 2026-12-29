// node tests/rename.test.js: renaming a [[name]] everywhere (made-up people)
'use strict';
const assert = require('assert'), R = require('../src/rename.js'), eq = assert.strictEqual;
const o = { names: ['Manuel'], others: ['Juan Manuel', 'Veronica'] }, to = 'Manuel Reyes', s = t => R.swap(t, to, o);
eq(s('Expense setup for [[Manuel]] and [[Axl]]'), 'Expense setup for [[Manuel Reyes]] and [[Axl]]');
eq(s('call Manuel, then [[manuel]].'), 'call Manuel Reyes, then [[Manuel Reyes]].');
eq(s('Manuela and manuel and Manuel2'), 'Manuela and manuel and Manuel2'); // whole words, as written
eq(s("Manuel's visa"), "Manuel Reyes's visa");
eq(s('Juan Manuel came, [[Juan Manuel]] too'), 'Juan Manuel came, [[Juan Manuel]] too');
eq(s('Manuel Reyes and [[Manuel]] Reyes'), 'Manuel Reyes and [[Manuel Reyes]]'); // no doubled last name
eq(s('Manuel@x.com https://x.com/Manuel'), 'Manuel@x.com https://x.com/Manuel');
eq(R.swap('Manuel and [[Manuel]]', to, { names: ['Manuel'], others: [], plain: false }), 'Manuel and [[Manuel Reyes]]');
// first name and full name that mean the same person
eq(R.swap('[[Byron]] and Byron Vee', 'Byron V. Smith', { names: ['Byron Vee', 'Byron'], others: [] }), '[[Byron V. Smith]] and Byron V. Smith');
eq(R.swap('Timecode sync', 'SMPTE', { names: ['timecode'], others: [] }), 'SMPTE sync');
// maybe someone else
eq(R.doubt('met Manuel Torres today', to, o), true); eq(R.doubt('met Manuel Friday', to, o), false); eq(R.doubt('Manuel L', to, o), false); eq(R.doubt('met Manuel Reyes', to, o), false); eq(R.doubt('Manuel Torres and Manuel', to, o), false);
eq(R.check('  Manuel   Reyes ', 'Manuel').to, 'Manuel Reyes'); assert.ok(R.check('[[x]]', 'a').err); assert.ok(R.check('', 'a').err);
console.log('rename: ok');
