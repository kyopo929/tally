/* Reads an Excel file (.xlsx) to look at it: every sheet, with dates, money and percentages written the way a person reads them.
   No library: the file is a zip of XML, unpacked by the browser. Loaded with the app but does nothing until a spreadsheet is opened. */
(function (root) {
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // Excel's built-in number formats that matter here (the rest are plain)
  const BUILTIN = { 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 14: 'm/d/yyyy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM', 20: 'h:mm', 21: 'h:mm:ss', 22: 'm/d/yyyy h:mm', 37: '#,##0', 38: '#,##0', 39: '#,##0.00', 40: '#,##0.00', 41: '#,##0', 42: '#,##0', 43: '#,##0.00', 44: '#,##0.00', 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss' };
  const bare = f => String(f || '').split(';')[0].replace(/"[^"]*"|\\.|_.|\*./g, '').replace(/\[(?!h+\]|m+\]|s+\])[^\]]*\]/gi, '');
  const isDate = f => /[dy]|m{3}|h|s|\[/i.test(bare(f).replace(/general/i, ''));
  const pad = n => String(n).padStart(2, '0');
  // A number the way its format shows it. Dates always say month, day and year (Jan 5, 2027), so 05/01 can't be misread
  function show(v, fmt, d1904) {
    const n = Number(v); if (v === '' || v == null || !isFinite(n)) return String(v == null ? '' : v);
    const f = bare(fmt);
    if (isDate(fmt) && n >= 0 && n < 2958466) {
      if (/\[h/i.test(f)) { const m = Math.round(n * 1440); return Math.floor(m / 60) + ':' + pad(m % 60); }
      const t = new Date(Date.UTC(d1904 ? 1904 : 1899, d1904 ? 0 : 11, d1904 ? 1 : 30) + Math.round(n * 86400) * 1000);
      const day = /[dy]|m{3}/i.test(f), time = /h/i.test(f), H = t.getUTCHours();
      return [day ? MON[t.getUTCMonth()] + ' ' + t.getUTCDate() + ', ' + t.getUTCFullYear() : '', time || !day ? (H % 12 || 12) + ':' + pad(t.getUTCMinutes()) + (H < 12 ? ' AM' : ' PM') : ''].filter(Boolean).join(' ');
    }
    const dec = (f.match(/\.([0#?]+)/) || [, ''])[1].length, pct = f.includes('%');
    if (pct) return (n * 100).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + '%';
    if (/[0#]/.test(f) && !/e\+/i.test(f)) return n.toLocaleString('en-US', { useGrouping: f.includes(','), minimumFractionDigits: dec, maximumFractionDigits: dec });
    return String(Math.round(n * 1e10) / 1e10);
  }
  const colNo = r => { let n = 0; for (const ch of r.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  async function unzip(blob) {
    const buf = new Uint8Array(await blob.arrayBuffer()), dv = new DataView(buf.buffer); let e = buf.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('not a zip');
    const files = {}; let q = dv.getUint32(e + 16, true);
    for (let i = 0, n = dv.getUint16(e + 10, true); i < n; i++) { const nl = dv.getUint16(q + 28, true), xl = dv.getUint16(q + 30, true), cl = dv.getUint16(q + 32, true); files[new TextDecoder().decode(buf.subarray(q + 46, q + 46 + nl))] = { m: dv.getUint16(q + 10, true), size: dv.getUint32(q + 20, true), at: dv.getUint32(q + 42, true) }; q += 46 + nl + xl + cl; }
    return async name => { const f = files[name]; if (!f) return null; const h = f.at, d = buf.subarray(h + 30 + dv.getUint16(h + 26, true) + dv.getUint16(h + 28, true)).subarray(0, f.size); if (!f.m) return new TextDecoder().decode(d); return new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
  }
  const xml = s => new DOMParser().parseFromString(s || '<x/>', 'application/xml'), tags = (x, n) => [...x.getElementsByTagName(n)];
  /* → { sheets: [name], read: async i => ({ rows: [[text]], num: [[is a number]], more: rows left out }) }: a sheet is only read when you look at it */
  async function open(blob, max) {
    const get = await unzip(blob), wb = xml(await get('xl/workbook.xml')), rel = {};
    tags(xml(await get('xl/_rels/workbook.xml.rels')), 'Relationship').forEach(r => { rel[r.getAttribute('Id')] = r.getAttribute('Target').replace(/^\/xl\/|^\//, ''); });
    const list = tags(wb, 'sheet').filter(s => !/hidden/i.test(s.getAttribute('state') || '')).map(s => ({ name: s.getAttribute('name') || '', path: 'xl/' + rel[s.getAttribute('r:id')] })).filter(s => /worksheets\//.test(s.path));
    if (!list.length) throw new Error('no sheet');
    const pr = tags(wb, 'workbookPr')[0], d1904 = !!pr && /^(1|true)$/.test(pr.getAttribute('date1904') || '');
    // text without the reading aids Asian files carry (rPh)
    const strs = tags(xml(await get('xl/sharedStrings.xml')), 'si').map(si => tags(si, 't').filter(t => t.parentNode.nodeName !== 'rPh').map(t => t.textContent).join(''));
    const st = xml(await get('xl/styles.xml')), own = {}; tags(st, 'numFmt').forEach(f => { own[f.getAttribute('numFmtId')] = f.getAttribute('formatCode'); });
    const xfs = tags(st, 'cellXfs')[0], fmts = xfs ? tags(xfs, 'xf').map(x => { const id = x.getAttribute('numFmtId'); return own[id] || BUILTIN[id] || ''; }) : [];
    const read = async i => {
      const all = tags(xml(await get(list[i].path)), 'row'), rows = [], num = [];
      for (const row of all) {
        const at = (Number(row.getAttribute('r')) || rows.length + 1) - 1; if (at >= max) break;
        while (rows.length < at) { rows.push([]); num.push([]); }
        const out = [], ns = []; let k = 0;
        for (const c of tags(row, 'c')) {
          const ref = c.getAttribute('r'), j = ref ? colNo(ref) : k, t = c.getAttribute('t'), v = (tags(c, 'v')[0] || {}).textContent; k = j + 1; if (j > 200) break;
          out[j] = t === 's' ? strs[+v] || '' : t === 'inlineStr' ? tags(c, 't').map(x => x.textContent).join('') : t === 'b' ? (v === '1' ? 'TRUE' : 'FALSE') : t === 'str' || t === 'e' || v == null ? v || '' : show(v, fmts[Number(c.getAttribute('s')) || 0], d1904);
          ns[j] = !t || t === 'n';
        }
        rows.push(Array.from(out, x => x == null ? '' : x)); num.push(ns);
      }
      const last = all.length ? Number(all[all.length - 1].getAttribute('r')) || all.length : 0;
      return { rows, num, more: Math.max(0, last - max) };
    };
    return { sheets: list.map(s => s.name), read };
  }
  const api = { show, isDate, open };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallySheet = api;
})(typeof window !== 'undefined' ? window : globalThis);
