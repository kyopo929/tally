/* ONI: a ranch planner for Oxygen Not Included. Pure functions, no DOM (the page is in src/app.js).
   Game data is oni/data.json, built by tools/build_oni.py from ONI.guide's export of the game files (MIT).
   Amounts are per cycle (600 s) unless a recipe is a batch (amounts per run of t seconds). */
(function (root) {
  const CYCLE = 600;
  const SNAIL = { slogo: 1, gildgo: 1 }; // Mucin trail: up to 30 kg/cycle while below 100% moisture
  const MUCIN_MAX = 30;

  // Indexes over the data: recipes by source, recipes that make or use each item (tags included)
  function index(d) {
    if (d._ix) return d._ix;
    const inTag = {}, makes = {}, uses = {}, bySrc = {};
    Object.entries(d.tags || {}).forEach(([t, ids]) => ids.forEach(id => (inTag[id] = inTag[id] || []).push(t)));
    d.r.forEach((r, i) => {
      (bySrc[r.s] = bySrc[r.s] || []).push(i);
      r.o.forEach(o => { (makes[o[0]] = makes[o[0]] || []).push(i); });
      r.i.forEach(x => { (uses[x[0]] = uses[x[0]] || []).push(i); });
    });
    const ix = { inTag, makes, uses, bySrc };
    Object.defineProperty(d, '_ix', { value: ix, enumerable: false });
    return ix;
  }
  const name = (d, id) => (d.n && d.n[id]) || String(id).replace(/_/g, ' ');
  const isTag = (d, id) => d.k && d.k[id] === 'tag';
  // Does item `id` satisfy input `want` (the item itself, or a tag it belongs to)?
  const fits = (d, id, want) => id === want || ((index(d).inTag[id] || []).includes(want));

  // A critter's diets (recipes with something eaten) and its other outputs (molts, meat, eggs, milk…)
  function critter(d, cid) {
    const rs = (index(d).bySrc[cid] || []).map(i => Object.assign({ idx: i }, d.r[i])).filter(r => r.m === 'c');
    return { id: cid, name: name(d, cid), info: (d.crit || {})[cid] || {}, diets: rs.filter(r => r.i.length), extras: rs.filter(r => !r.i.length) };
  }
  function critters(d) {
    return Object.keys(d.crit || {}).map(id => critter(d, id)).sort((a, b) => a.name.localeCompare(b.name));
  }

  // How much one run (or one building/critter for a cycle) makes of `id`, for a recipe. null if it can't say.
  function outAmt(d, r, id) { const o = r.o.find(x => fits(d, id, x[0]) || x[0] === id); return o && o[1] != null ? o[1] : null; }
  function inAmt(d, r, id) { const x = r.i.find(x => fits(d, id, x[0])); return x && x[1] != null ? x[1] : null; }

  // Scale a recipe to make (or use up) qty of item id per cycle.
  // Returns {k: how many runs per cycle (batch) or buildings/critters (continuous), busy: buildings kept busy, ins, outs}
  function scale(d, r, id, qty, side) {
    const per = side === 'make' ? outAmt(d, r, id) : inAmt(d, r, id);
    if (!per || r.m === 'h' || r.m === 'x') return null;
    const k = qty / per;
    const mul = a => (a == null ? null : a * k);
    return {
      k, busy: r.m === 'b' ? k * (r.t || 0) / CYCLE : k,
      ins: r.i.map(x => [x[0], mul(x[1]), x[2]]),
      outs: r.o.map(o => [o[0], o[1] == null ? null : mul(o[1]), o[2], o[3]])
    };
  }

  /* The plan for a ranch.
     st = {rows: [{c: critter id, n: count, d: diet index}], happy: bool, moist: 0..1,
           src: {item: recipe index}  (where a needed item comes from),
           use: {item: recipe index}} (what a spare item is turned into)
     Returns {L: item -> {u: used, m: made, unit}, steps: [{key, label, r, k, busy, ins, outs, kind}], edges: [[from, to]], notes, ranch} */
  function plan(d, st) {
    const L = {}, steps = [], edges = [], notes = [];
    const add = (id, u, m, unit) => { const x = L[id] = L[id] || { u: 0, m: 0, unit: unit || 'kg' }; x.u += u; x.m += m; if (unit) x.unit = unit; };
    const happy = st.happy !== false, moist = st.moist == null ? 1 : st.moist;
    let tiles = 0, eggs = 0, repl = 0, inc = 0, count = 0;
    (st.rows || []).forEach(row => {
      const n = +row.n || 0; if (!n || !d.crit[row.c]) return;
      const c = critter(d, row.c), key = 'c:' + row.c;
      count += n;
      const step = { key, label: c.name, kind: 'critter', id: row.c, k: n, ins: [], outs: [] };
      const diet = c.diets[row.d || 0] || c.diets[0];
      if (diet) {
        diet.i.forEach(x => { if (x[1] != null) { add(x[0], x[1] * n, 0, x[2]); step.ins.push([x[0], x[1] * n, x[2]]); } else step.ins.push([x[0], null, x[2]]); edges.push([x[0], key]); });
        diet.o.forEach(o => {
          let a = o[1];
          if (a == null && o[3] != null && diet.i[0] && diet.i[0][2] === 'kg') a = diet.i[0][1] * o[3];
          if (a == null) { notes.push(c.name + ' on ' + name(d, diet.i[0] && diet.i[0][0]) + ': makes ' + name(d, o[0]) + ' at ' + Math.round((o[3] || 0) * 100) + '% of the food eaten.'); step.outs.push([o[0], null, o[2]]); edges.push([key, o[0]]); add(o[0], 0, 0, o[2]); return; }
          add(o[0], 0, a * n, o[2]); step.outs.push([o[0], a * n, o[2]]); edges.push([key, o[0]]);
        });
      }
      c.extras.forEach(r => r.o.forEach(o => {
        let a = o[1]; if (a == null) return;
        const kind = d.k[o[0]];
        if (SNAIL[row.c] && o[0] === 'mucin') a = MUCIN_MAX * moist;
        else if (!happy) { if (kind === 'egg') a /= 10; else if (kind !== 'food') return; }
        if (a <= 0) return;
        add(o[0], 0, a * n, o[2]); step.outs.push([o[0], a * n, o[2]]); edges.push([key, o[0]]);
      }));
      steps.push(step);
      const info = c.info;
      if (info.sp) tiles += info.sp * n;
      if (info.fert) { eggs += n / (happy ? info.fert : info.fert * 10); }
      if (info.age) { repl += n / info.age; if (info.inc) inc += n / info.age * info.inc / 5; }
    });
    // Goals: amounts you want a cycle, taken out at the end of the chain
    (st.goals || []).forEach(g => {
      const q = +g.q || 0; if (!g.id || q <= 0) return;
      const key = 'goal:' + g.id, unit = unitOf(d, g.id);
      add(g.id, q, 0, unit); edges.push([g.id, key]);
      steps.push({ key, label: 'Goal', kind: 'goal', id: g.id, k: q, unit, ins: [[g.id, q, unit]], outs: [] });
    });
    const net = id => L[id] ? L[id].m - L[id].u : 0;
    const choices = [];
    Object.entries(st.use || {}).forEach(([id, i]) => choices.push(['use', id, i]));
    Object.entries(st.src || {}).forEach(([id, i]) => choices.push(['src', id, i]));
    const done = new Set();
    for (let pass = 0; pass < 8; pass++) {
      let changed = false;
      for (const [side, id, i] of choices) {
        const key = side + ':' + id; if (done.has(key)) continue;
        const r = i >= 0 ? d.r[i] : null; if (!r) { done.add(key); continue; }
        const have = net(id);
        const qty = side === 'use' ? have : -have;
        if (qty <= 1e-9) continue;
        const sc = scale(d, r, id, qty, side === 'use' ? 'use' : 'make'); if (!sc) { done.add(key); continue; }
        done.add(key); changed = true;
        const skey = 'r:' + i + ':' + id;
        sc.ins.forEach(x => { if (x[1] == null) return; const iid = side === 'use' && fits(d, id, x[0]) ? id : x[0]; add(iid, x[1], 0, x[2]); edges.push([iid, skey]); });
        sc.outs.forEach(o => { if (o[1] == null) return; add(o[0], 0, o[1], o[2]); edges.push([skey, o[0]]); });
        steps.push({ key: skey, label: name(d, r.s), kind: ['critter', 'plant', 'geyser'].includes(d.k[r.s]) ? d.k[r.s] : 'building', auto: !(st.src || {})[id] && side === 'src' && unitOf(d, id) === '%', id: r.s, r: i, side, item: id, k: sc.k, busy: sc.busy, batch: r.m === 'b', ins: sc.ins, outs: sc.outs });
      }
      // Feed farms: a plant critters graze (amount in % of a plant's growth) is grown on its own, unless you said not to
      if (st.autoFeed !== false) Object.keys(L).forEach(id => {
        if (L[id].unit !== '%' || net(id) > -1e-9 || (st.src || {})[id] != null || choices.some(c => c[0] === 'src' && c[1] === id)) return;
        const g = growth(d, id); if (g != null) { choices.push(['src', id, g]); changed = true; }
      });
      if (!changed) break;
    }
    const ranch = { count, tiles, stables: tiles ? Math.ceil(tiles / 96) : 0, eggs, repl, incubators: count ? Math.max(1, Math.ceil(inc)) : 0 };
    return { L, steps, edges, notes, ranch };
  }

  // The unit an item is counted in (kg, units, % of a plant, kcal), from the first recipe that names it
  function unitOf(d, id) {
    const ix = index(d);
    for (const i of (ix.makes[id] || []).concat(ix.uses[id] || [])) { const r = d.r[i]; const x = r.o.concat(r.i).find(y => y[0] === id); if (x && r.m !== 'h') return x[2]; }
    return 'kg';
  }
  // The recipe for a plant growing (it makes its own % growth), if there is one
  function growth(d, pid) {
    const i = (index(d).bySrc[pid] || []).find(i => d.r[i].m === 'c' && d.r[i].o.some(o => o[0] === pid && o[2] === '%'));
    return i == null ? null : i;
  }
  // A plant: its growing conditions, what one plant takes and yields a cycle, and its seed
  function plantInfo(d, pid) {
    const rs = (index(d).bySrc[pid] || []).map(i => Object.assign({ idx: i }, d.r[i])).filter(r => r.m === 'c');
    const yields = rs.filter(r => !r.o.some(o => o[0] === pid && o[2] === '%'));
    const seedRow = rs.map(r => r.o.find(o => d.k[o[0]] === 'seed' || /_seed$/.test(o[0]))).find(Boolean);
    let seed = seedRow ? seedRow[0] : null;
    if (!seed) seed = Object.keys(d.k).find(k => d.k[k] === 'seed' && (d.d || {})[k] === 'The Seed of a ' + name(d, pid) + '.') || null;
    return { id: pid, name: name(d, pid), info: (d.plant || {})[pid] || {}, yields, growth: growth(d, pid), seed };
  }
  // Ways to get an item and what it can be turned into, scaled to qty per cycle.
  function explain(d, id, qty) {
    const ix = index(d), q = qty > 0 ? qty : 100;
    const row = (i, side) => {
      const r = d.r[i], sc = scale(d, r, id, q, side);
      return { i, r, src: r.s, label: name(d, r.s), kind: d.k[r.s] || 'other', sc, note: r.note || '' };
    };
    const makeIdx = new Set(ix.makes[id] || []);
    const useIdx = new Set(ix.uses[id] || []);
    (ix.inTag[id] || []).forEach(t => (ix.uses[t] || []).forEach(i => useIdx.add(i)));
    const all = (set, side) => [...set].map(i => row(i, side));
    const makes = all(makeIdx, 'make'), uses = all(useIdx, 'use');
    const order = x => (x.r.m === 'h' ? 3 : x.r.m === 'x' ? 2 : x.kind === 'critter' ? 0 : 1);
    makes.sort((a, b) => order(a) - order(b) || a.label.localeCompare(b.label));
    uses.sort((a, b) => order(a) - order(b) || a.label.localeCompare(b.label));
    const members = isTag(d, id) ? (d.tags[id] || []) : [];
    return { id, name: name(d, id), kind: d.k[id] || 'other', q, makes, uses, tags: ix.inTag[id] || [], members };
  }

  // Columns for the chain picture: things with nothing feeding them on the left, then each step one column further right.
  function layout(p) {
    const preds = {}, nodes = new Set();
    p.edges.forEach(([a, b]) => { nodes.add(a); nodes.add(b); (preds[b] = preds[b] || new Set()).add(a); });
    const col = {};
    const get = (n, seen) => {
      if (col[n] != null) return col[n];
      if (seen.has(n)) return 0; seen.add(n);
      let c = 0; (preds[n] || []).forEach(a => { c = Math.max(c, get(a, seen) + 1); });
      seen.delete(n); return (col[n] = c);
    };
    nodes.forEach(n => get(n, new Set()));
    const cols = [];
    nodes.forEach(n => { (cols[col[n]] = cols[col[n]] || []).push(n); });
    return { cols: cols.filter(Boolean), col };
  }

  // Split the chain into the parts that don't touch each other (a Puft ranch and an unrelated Pearl goal are two charts).
  // Returns [{nodes: [...], cols: [[...]], steps: [...]}], biggest first.
  function parts(p) {
    const adj = {}, link = (a, b) => { (adj[a] = adj[a] || new Set()).add(b); (adj[b] = adj[b] || new Set()).add(a); };
    p.edges.forEach(([a, b]) => link(a, b));
    const lay = layout(p), seen = new Set(), out = [];
    Object.keys(adj).forEach(start => {
      if (seen.has(start)) return;
      const comp = new Set([start]), todo = [start]; seen.add(start);
      while (todo.length) { const n = todo.pop(); (adj[n] || []).forEach(m => { if (!seen.has(m)) { seen.add(m); comp.add(m); todo.push(m); } }); }
      const cols = lay.cols.map(c => c.filter(n => comp.has(n))).filter(c => c.length);
      out.push({ nodes: [...comp], cols, steps: p.steps.filter(s => comp.has(s.key)) });
    });
    return out.sort((a, b) => b.nodes.length - a.nodes.length);
  }

  // A recipe's lasting name (survives a data rebuild that reorders recipes): source|inputs>outputs
  const rkey = r => r.s + '|' + r.i.map(x => x[0]).join(',') + '>' + r.o.map(x => x[0]).join(',');
  function byKey(d, key) { const ix = index(d); if (!ix.keys) { ix.keys = {}; d.r.forEach((r, i) => { const k = rkey(r); if (ix.keys[k] == null) ix.keys[k] = i; }); } return ix.keys[key]; }
  // st with src/use given as recipe keys → the same with recipe indexes (unknown keys dropped)
  function resolve(d, st) {
    const m = o => { const x = {}; Object.entries(o || {}).forEach(([id, k]) => { const i = k === 'none' ? -1 : typeof k === 'number' ? k : byKey(d, k); if (i != null) x[id] = i; }); return x; };
    return Object.assign({}, st, { src: m(st.src), use: m(st.use) });
  }

  const api = { parts, unitOf, growth, plantInfo, rkey, byKey, resolve, CYCLE, MUCIN_MAX, index, name, fits, critter, critters, scale, plan, explain, layout };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyOni = api;
})(typeof window !== 'undefined' ? window : this);
