// node tests/oni.test.js — checks the ONI ranch planner (src/oni.js) against oni/data.json.
'use strict';
const assert = require('assert');
const O = require('../src/oni.js');
const d = require('../oni/data.json');
let n = 0;
const ok = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAIL: ' + name); throw e; } };
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-3 * Math.max(1, Math.abs(b)), (msg || '') + ' ' + a + ' ≠ ' + b);
const find = (src, test) => d.r.findIndex(r => r.s === src && test(r));
const brine = find('desalinator', r => r.i[0][0] === 'brine');
const crushMolt = find('rock_crusher', r => r.i[0][0] === 'slogo_molt');
const musher = find('microbe_musher', r => r.o[0][0] === 'mush_bar');

ok('every critter has a name and the ranch ones their facts', () => {
  const cs = O.critters(d);
  assert.ok(cs.length >= 60);
  const s = cs.find(c => c.id === 'slogo');
  assert.strictEqual(s.name, 'Slogo'); assert.strictEqual(s.info.sp, 12); assert.strictEqual(s.info.age, 25);
  near(s.diets[0].i[0][1], 100); near(s.diets[0].o[0][1], 50);
});
ok('8 Slogos: salt, dirt, mucin, molt, eggs, stable', () => {
  const p = O.plan(d, { rows: [{ c: 'slogo', n: 8 }], happy: true, moist: 1 });
  near(p.L.salt.u, 800); near(p.L.dirt.m, 400); near(p.L.mucin.m, 240); near(p.L.slogo_molt.m, 80);
  assert.strictEqual(p.ranch.stables, 1); near(p.ranch.tiles, 96); near(p.ranch.eggs, 8 / 1.5);
});
ok('half the time wet halves the mucin; unhappy drops molts', () => {
  const p = O.plan(d, { rows: [{ c: 'slogo', n: 8 }], happy: false, moist: 0.5 });
  near(p.L.mucin.m, 120); assert.ok(!p.L.slogo_molt);
});
ok('salt from brine and molts crushed', () => {
  const p = O.plan(d, { rows: [{ c: 'slogo', n: 8 }], src: { salt: brine }, use: { slogo_molt: crushMolt } });
  near(p.L.brine.u, 800 / 0.3); near(p.L.salt.m - p.L.salt.u, 0); near(p.L.lime.m, 80); near(p.L.slogo_molt.m - p.L.slogo_molt.u, 0);
  const des = p.steps.find(s => s.id === 'desalinator'); near(des.busy, 800 / 900);
  const rc = p.steps.find(s => s.id === 'rock_crusher'); near(rc.k, 8); near(rc.busy, 8 * 40 / 600);
});
ok('mucin into mush bars uses dirt too (tag input)', () => {
  const p = O.plan(d, { rows: [{ c: 'slogo', n: 8 }], use: { mucin: musher } });
  near(p.L.mucin.u, 240); near(p.L.dirt.u, 240); near(p.L.mush_bar.m, 240 / 75);
});
ok('explain salt: desalinator for 800 kg', () => {
  const x = O.explain(d, 'salt', 800);
  const des = x.makes.find(m => m.i === brine); near(des.sc.k, 800 / 900); near(des.sc.ins[0][1], 800 / 0.3);
  assert.ok(x.uses.some(u => u.src === 'slogo'));
});
ok('explain dirt includes the musher through the tag', () => {
  const x = O.explain(d, 'mucin', 75);
  assert.ok(x.uses.some(u => u.src === 'microbe_musher'));
});
ok('layout puts brine left of salt left of slogos', () => {
  const p = O.plan(d, { rows: [{ c: 'slogo', n: 8 }], src: { salt: brine }, use: { slogo_molt: crushMolt } });
  const { col } = O.layout(p);
  assert.ok(col.brine < col.salt && col.salt < col['c:slogo'] && col['c:slogo'] < col.slogo_molt && col.slogo_molt < col.lime);
});
console.log('oni: ' + n + ' passed');
