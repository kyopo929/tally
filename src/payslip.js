/* Payslips: a salary slip as a PDF, one A4 page per pay period. Pure functions, no DOM and no library (the page is in src/app.js, openPayslip).
   A slip: { company, address, period, name, job, loc (work location), bank, iban, paid,
   basic, housing, extra: [[what, amount]], off (taken off the pay), why, start }. Amounts in dirhams.
   logo (pdf's third argument): { data: base64 of a JPEG in color, w, h }.
   No names, addresses or bank details belong in this file: they're typed once in Tally and kept locked with Payments. */
(function (root) {
  const r2 = n => Math.round((Number(n) || 0) * 100) / 100;
  const money = n => 'AED ' + r2(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function int(n) {
    if (!n) return 'Zero';
    const three = k => [k >= 100 ? ONES[Math.floor(k / 100)] + ' Hundred' : '', k % 100 < 20 ? ONES[k % 100] : [TENS[Math.floor(k % 100 / 10)], ONES[k % 10]].filter(Boolean).join(' ')].filter(Boolean).join(' ');
    return [[1e6, ' Million'], [1e3, ' Thousand'], [1, '']].map(([d, w]) => { const k = Math.floor(n / d) % 1000; return k ? three(k) + w : ''; }).filter(Boolean).join(' ');
  }
  // 7057.69 → "Seven Thousand Fifty Seven UAE Dirhams and Sixty Nine Fils"
  function words(n) { const f = Math.round(Math.abs(Number(n) || 0) * 100), d = Math.floor(f / 100), c = f % 100; return int(d) + ' UAE Dirham' + (d === 1 ? '' : 's') + (c ? ' and ' + int(c) + ' Fils' : ''); }
  const gross = s => r2(r2(s.basic) + r2(s.housing) + (s.extra || []).reduce((a, x) => a + r2(x[1]), 0)), deducted = s => r2(s.off), net = s => r2(gross(s) - deducted(s));
  // What was paid is what they got in the bank. Anything taken off goes back on top, then it's split the way their salary is
  function split(paid, off, usd, housing) { const g = r2(r2(paid) + r2(off)), t = (Number(usd) || 0) + (Number(housing) || 0), h = t ? r2(g * (Number(housing) || 0) / t) : 0; return { basic: r2(g - h), housing: h }; }
  // An IBAN with its check digits right (AE ones have 23 characters)
  function iban(s) {
    const x = String(s || '').replace(/[\s-]/g, '').toUpperCase(); if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(x) || (x.startsWith('AE') && x.length !== 23)) return false;
    let m = 0; for (const ch of x.slice(4) + x.slice(0, 4)) for (const d of String(parseInt(ch, 36))) m = (m * 10 + +d) % 97; return m === 1;
  }

  // ---- the PDF: Helvetica (built into every PDF reader), with its letter widths for lining up amounts
  const W = [[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584],
    [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]];
  const SAME = { '’': '\x92', '‘': '\x91', '“': '\x93', '”': '\x94', '–': '\x96', '—': '\x97', '•': '\x95', '€': '\x80' };
  const latin = s => [...String(s == null ? '' : s).normalize('NFC')].map(c => SAME[c] || (c.charCodeAt(0) < 256 ? c : c.normalize('NFKD').replace(/[^\x20-\x7e]/g, '') || '?')).join('').replace(/[\x00-\x1f]/g, ' ');
  const width = (s, size, b) => [...s].reduce((a, c) => a + (W[b ? 1 : 0][c.charCodeAt(0) - 32] || 556), 0) * size / 1000;
  function page(s, logo) {
    const out = [], L = 48, R = 547, M = 297.5; let y = 794;
    const f = n => (Math.round(n * 100) / 100).toString();
    const text = (x, yy, str, size, o) => { o = o || {}; let t = latin(str); if (!t) return; while (o.max && size > 6 && width(t, size, o.b) > o.max) size -= .25; const w = width(t, size, o.b); out.push('BT ' + (o.g || 0) + ' g /F' + (o.b ? 2 : 1) + ' ' + f(size) + ' Tf ' + f(o.a === 'r' ? x - w : o.a === 'c' ? x - w / 2 : x) + ' ' + f(yy) + ' Td (' + t.replace(/[\\()]/g, '\\$&') + ') Tj ET'); };
    const line = (x1, y1, x2, y2) => out.push('.75 G .6 w ' + f(x1) + ' ' + f(y1) + ' m ' + f(x2) + ' ' + f(y2) + ' l S');
    const H = 20, head = (a, b) => { out.push('.93 g ' + L + ' ' + f(y - H) + ' ' + (R - L) + ' ' + H + ' re f'); text(L + 8, y - 13.5, a, 9.5, { b: 1 }); if (b) text(M + 8, y - 13.5, b, 9.5, { b: 1 }); line(L, y, R, y); y -= H; line(L, y, R, y); };
    // rows: [[label, value], [label, value]] in two halves; amounts to the right
    const row = (a, b, o) => { o = o || {}; const put = (c, x, end) => { if (!c) return; text(x + 8, y - 13.5, c[0], 9.5, { b: o.b, g: o.b ? 0 : .35 }); if (o.r) text(end - 8, y - 13.5, c[1], 9.5, { b: o.b, a: 'r', max: 130 }); else text(x + 92, y - 13.5, c[1], 9.5, { max: end - x - 98 }); }; put(a, L, o.w ? R : M); put(b, M, R); y -= H; line(L, y, R, y); };
    // Like a letterhead: logo on the left, company on the right, then the title and the dates on one line. No logo: the company name takes its place
    const top = y + 12, addr = String(s.address || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, 4); let lh = 0, ry = top - 11;
    if (logo) { const k = Math.min(150 / logo.w, 48 / logo.h), w = logo.w * k; lh = logo.h * k; out.push('q ' + f(w) + ' 0 0 ' + f(lh) + ' ' + L + ' ' + f(top - lh) + ' cm /Logo Do Q'); text(R, ry, s.company, 13, { b: 1, a: 'r', max: 300 }); ry -= 15; }
    else { text(L, ry - 2, s.company, 15, { b: 1, max: 270 }); lh = 16; }
    addr.forEach(x => { text(R, ry, x, 9.5, { a: 'r', g: .35, max: logo ? 300 : 210 }); ry -= 13; });
    y = Math.min(top - lh, ry + 10) - 40; // the logo's own guidelines: clear space of nearly half its height
    text(L, y, 'Salary Slip', 15, { b: 1 }); text(R, y, s.period, 10.5, { a: 'r', max: 380 }); y -= 14;
    const boxTop = y;
    head('Employee Information');
    const info = [['Name', s.name], ['Designation', s.job], ['Work location', s.loc], ['Start date', s.start], ['Paid on', s.paid]].filter(x => x[1]);
    for (let i = 0; i < info.length; i += 2) row(info[i], info[i + 1]);
    const bank = [['Bank', s.bank], ['IBAN', s.iban]].filter(x => x[1]);
    if (bank.length) { head('Salary Transferred To'); for (let i = 0; i < bank.length; i += 2) row(bank[i], bank[i + 1]); }
    // Only what applies: no housing line for someone without it, no deductions unless there are some
    const cut = x => x.length > 26 ? x.slice(0, 25) + '...' : x, h = r2(s.housing), off = deducted(s);
    const earn = [['Basic salary', money(s.basic)]].concat(h ? [['Housing allowance', money(h)]] : [], (s.extra || []).map(x => [cut(x[0]), money(x[1])]));
    head('Earnings', off ? 'Deductions' : ''); earn.forEach((x, i) => row(x, off && !i ? [cut(s.why || 'Deduction'), money(off)] : null, { r: 1, w: !off }));
    if (off) row(['Gross salary', money(gross(s))], ['Total deductions', money(off)], { r: 1, b: 1 });
    out.push('.93 g ' + L + ' ' + f(y - 28) + ' ' + (R - L) + ' 28 re f'); text(L + 8, y - 18, 'Net salary paid', 11.5, { b: 1 }); text(R - 8, y - 18, money(net(s)), 11.5, { b: 1, a: 'r' }); y -= 28; line(L, y, R, y);
    text(L + 8, y - 13.5, 'In words', 9.5, { g: .35 }); text(L + 60, y - 13.5, words(net(s)), 9.5, { max: R - L - 68 }); y -= H; line(L, y, R, y);
    line(L, boxTop, L, y); line(R, boxTop, R, y);
    text(L, y - 22, 'This payslip was generated automatically and does not require a signature.', 9, { g: .35 });
    return out.join('\n');
  }
  // → the PDF's bytes, one page per slip
  function pdf(slips, title, logo) {
    const objs = [], n = slips.length, str = s => '(' + latin(s).replace(/[\\()]/g, '\\$&') + ')';
    objs.push('<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Count ' + n + ' /Kids [' + slips.map((_, i) => (6 + i * 2) + ' 0 R').join(' ') + '] >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>', '<< /Title ' + str(title || 'Payslip') + ' >>');
    slips.forEach((s, i) => { const c = page(s, logo); objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>' + (logo ? ' /XObject << /Logo ' + (6 + n * 2) + ' 0 R >>' : '') + ' >> /Contents ' + (7 + i * 2) + ' 0 R >>', '<< /Length ' + c.length + ' >>\nstream\n' + c + '\nendstream'); });
    if (logo) { const b = atob(logo.data); objs.push('<< /Type /XObject /Subtype /Image /Width ' + logo.w + ' /Height ' + logo.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + b.length + ' >>\nstream\n' + b + '\nendstream'); }
    let o = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'; const at = objs.map((b, i) => { const p = o.length; o += (i + 1) + ' 0 obj\n' + b + '\nendobj\n'; return p; }), x = o.length;
    o += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + at.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R /Info 5 0 R >>\nstartxref\n' + x + '\n%%EOF';
    return Uint8Array.from(o, c => c.charCodeAt(0));
  }
  const api = { words, split, gross, deducted, net, iban, pdf, money };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyPayslip = api;
})(typeof window !== 'undefined' ? window : globalThis);
