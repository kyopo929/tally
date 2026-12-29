// Two devices changed the same item: node tests/merge.test.js
const assert = require('assert'), src = require('fs').readFileSync(__dirname + '/../src/app.js', 'utf8');
const at = src.indexOf('  function mergeFields('), mergeFields = new Function(src.slice(at, src.indexOf('\n  }\n', at) + 4) + '; return mergeFields;')();
const base = { id: 'appcfg', cfg: { order: [1], learn: { a: 1 }, old: 1 } };
// each side changed a different setting: both stay
assert.deepStrictEqual(mergeFields(base, { id: 'appcfg', cfg: { order: [2], learn: { a: 1 }, old: 1 } }, { id: 'appcfg', cfg: { order: [1], learn: { a: 1 }, old: 1, logo: 'x' } }).cfg, { order: [2], learn: { a: 1 }, old: 1, logo: 'x' });
// both changed the same one: this device wins; one removed on the other side stays removed
assert.deepStrictEqual(mergeFields(base, { id: 'appcfg', cfg: { order: [2], learn: { a: 1 }, old: 1 } }, { id: 'appcfg', cfg: { order: [3], learn: { a: 1 } } }).cfg, { order: [2], learn: { a: 1 } });
// ordinary fields as before
assert.deepStrictEqual(mergeFields({ title: 'a', due: '1' }, { title: 'b', due: '1' }, { title: 'a', due: '2' }), { title: 'b', due: '2' });
console.log('merge: ok');
