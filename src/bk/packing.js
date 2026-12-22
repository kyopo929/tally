// Reads WET's packing list PDF. `items` are the PDF's bits of text with their place on the page: [{p, x, y, w, s}], y from the top.
// Gives {so, po, shipped, rows: [{item, client, desc, qty}]}, or null when it isn't a packing list.
function readPacking(items) {
  const mid = t => t.x + t.w / 2, is = (t, re) => re.test(t.s.trim());
  const pages = [...new Set(items.map(t => t.p))], out = { so: '', po: '', shipped: '', rows: [] };
  let cols = null, seen = false;
  // the value printed in the box under a heading
  const under = (pg, re) => { const h = pg.find(t => is(t, re)); if (!h) return ''; const v = pg.filter(t => t.y > h.y + 4 && t.y < h.y + 40 && Math.abs(mid(t) - mid(h)) < 45).sort((a, b) => a.y - b.y || Math.abs(mid(a) - mid(h)) - Math.abs(mid(b) - mid(h)))[0]; return v ? v.s.trim() : ''; };
  for (const p of pages) {
    const pg = items.filter(t => t.p === p && t.s.trim());
    if (pg.some(t => is(t, /^packing list$/i))) seen = true;
    out.so = out.so || under(pg, /^s\.?\s?o\.? no\.?$/i); out.po = out.po || under(pg, /^p\.?\s?o\.? no\.?$/i); out.shipped = out.shipped || under(pg, /^ship date$/i);
    const hq = pg.find(t => is(t, /^quantity shipped$/i)), hi = hq && pg.find(t => is(t, /^item$/i) && Math.abs(t.y - hq.y) < 5), hw = hq && pg.find(t => is(t, /^wet\s?care id$/i) && Math.abs(t.y - hq.y) < 5);
    // headings sit in the middle of their columns, so the edges are halfway between them
    if (hq && hi && hw) { const a = (mid(hw) + mid(hi)) / 2; cols = { a, b: 2 * mid(hi) - a, q: hq.x - 25, top: hq.y }; } else if (cols) cols = { ...cols, top: 0 };
    if (!cols) continue;
    const lines = [];
    for (const t of pg.filter(t => t.y > cols.top + 5).sort((x, y) => x.y - y.y || x.x - y.x)) { const l = lines[lines.length - 1]; if (l && Math.abs(l.y - t.y) < 4) l.t.push(t); else lines.push({ y: t.y, t: [t] }); }
    for (const { t } of lines) {
      const cell = (lo, hi2) => t.filter(k => k.x >= lo - 4 && k.x < hi2 - 4).sort((x, y) => x.x - y.x).map(k => k.s.trim()).join(' ').trim();
      const qty = cell(cols.q, Infinity).replace(/,/g, ''), row = { item: cell(cols.a, cols.b), client: cell(-Infinity, cols.a), desc: cell(cols.b, cols.q), qty: +qty };
      if (/^\d+(\.\d+)?$/.test(qty) && (row.item || row.client)) out.rows.push(row);
    }
  }
  const d = out.shipped.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); out.shipped = d ? `${d[3]}-${d[1].padStart(2, '0')}-${d[2].padStart(2, '0')}` : '';
  return seen && out.rows.length ? out : null;
}
if (typeof module !== 'undefined') module.exports = { readPacking };
