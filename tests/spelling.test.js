const S = require('../src/spelling.js'), assert = require('assert');
assert.deepStrictEqual(['online', 'ON-LINE', 'Online banking', '12'].map(S.check), ['Online', 'Online', 'Online banking', '12']);
assert.deepStrictEqual(['ovh', 'Overhead', 'over head ', 'Overhead crane'].map(S.site), ['OVH', 'OVH', 'OVH', 'Overhead crane']);
let f = S.pick(['Acme Co', 'acme co', 'Acme  Co', 'Acme Co', 'bank fees', 'Bank fees', 'solo  one']);
assert.strictEqual(f('ACME CO'), 'Acme Co'); assert.strictEqual(f('bank fees'), 'Bank fees'); assert.strictEqual(f('solo  one'), 'solo  one'); assert.strictEqual(f('new'), 'new'); assert.strictEqual(f(''), '');
assert.strictEqual(S.pick(['ann lee', 'ann lee'], ['Ann Lee'])('ann lee'), 'Ann Lee'); // the roster's spelling wins
const P = (v, s) => S.near(v, s).map(p => p.map(x => x[0]).join('/'));
assert.deepStrictEqual(P(['Nelson Vazquez', 'Nelson Vasquez', 'Nelson Vasquez']), ['Nelson Vasquez/Nelson Vazquez']);
assert.deepStrictEqual(P(['Site 1 rent', 'Site 2 rent']), []); assert.deepStrictEqual(P(['ABC', 'ABD']), []); assert.deepStrictEqual(P(['A-One LLC', 'A One LLC']), ['A-One LLC/A One LLC']);
assert.deepStrictEqual(P(['Mary Li', 'Mary Lu'], [S.pairKey('mary lu', 'Mary Li')]), []); // marked as different
console.log('spelling ok');
