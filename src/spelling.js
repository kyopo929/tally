// One spelling for the names typed into Payments. The same words in different capitals or spacing are settled here;
// names that are only nearly the same are offered as pairs, for a person to decide.
(function (root) {
  const tidy = v => String(v == null ? '' : v).trim().replace(/\s+/g, ' '), key = v => tidy(v).toLowerCase(), bare = v => key(v).replace(/[^\p{L}\p{N}]/gu, '');
  const check = v => /^\s*on-?\s?line\s*$/i.test(v || '') ? 'Online' : v, site = v => /^\s*(ovh|over-?\s?head)\s*$/i.test(v || '') ? 'OVH' : v;
  // The spelling to use for each name: a preferred one (the roster's), else the one used most, else the one with capitals
  function pick(values, prefer) {
    const by = new Map(), want = new Map((prefer || []).filter(Boolean).map(v => [key(v), tidy(v)]));
    values.forEach(v => { const k = key(v); if (!k) return; if (!by.has(k)) by.set(k, new Map()); const m = by.get(k); m.set(v, (m.get(v) || 0) + 1); });
    const out = new Map(), low = v => v === v.toLowerCase() ? 1 : 0;
    by.forEach((m, k) => { if (want.has(k)) out.set(k, want.get(k)); else if (m.size > 1) out.set(k, tidy([...m].sort((a, b) => b[1] - a[1] || low(a[0]) - low(b[0]) || (a[0] < b[0] ? -1 : 1))[0][0])); });
    return v => { const k = key(v); return out.has(k) ? out.get(k) : v; };
  }
  function dist(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1; let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
    return p[b.length];
  }
  const pairKey = (a, b) => [key(a), key(b)].sort().join('|');
  // Pairs that may be one name spelled two ways: [[a, times used], [b, times used]], the more used first. Different numbers are different names
  function near(values, skip) {
    const n = new Map(); values.forEach(v => { if (key(v)) n.set(v, (n.get(v) || 0) + 1); });
    const L = [...n].map(([v, c]) => ({ v, c, b: bare(v), d: String(v).replace(/\D/g, '') })), out = [], no = new Set(skip || []);
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (!a.b || !b.b || a.d !== b.d || key(a.v) === key(b.v)) continue;
      const len = Math.min(a.b.length, b.b.length), max = len < 5 ? 0 : len < 8 ? 1 : 2; if (dist(a.b, b.b, max) > max || no.has(pairKey(a.v, b.v))) continue;
      out.push(a.c >= b.c ? [[a.v, a.c], [b.v, b.c]] : [[b.v, b.c], [a.v, a.c]]);
    }
    return out;
  }
  const api = { tidy, key, check, site, pick, near, pairKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallySpelling = api;
})(typeof window !== 'undefined' ? window : globalThis);
