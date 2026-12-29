/* Staff lists: reads rows pasted from Excel or SharePoint and finds who each row is about. Pure functions, no DOM.
   With a header row the columns can be in any order (Name, Passport No, Emirates ID, UID, Visa expiry, Mobile…).
   Without one: name, WET or DULSCO, visa/EID expiry, passport expiry, link; Emirates ID, visa file and passport numbers are known by their shape. */
(function (root) {
  const DATES = ['visaExp', 'eidExp', 'passExp', 'start', 'dob'];
  const NUMS = ['pass', 'visa', 'eid', 'nat', 'dob']; // kept locked with the passphrase
  // What a column is, from its heading. Expiry first: "Passport Expiry" is a date, "Passport" a number.
  function column(h) {
    const s = String(h || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim(); if (!s) return '';
    const has = re => re.test(s);
    if (has(/\b(issue|issued|issuing)\b/)) return '';
    if (has(/\b(exp|expiry|expires|expiration|valid|validity)\b/)) return has(/pass/) ? 'passExp' : has(/visa|residen/) ? 'visaExp' : has(/emirates|\beid\b/) ? 'eidExp' : '';
    if (has(/emergency/)) return ''; // not kept in Tally, and its phone number isn't the person's own
    if (has(/passport|^pp( no| number)?$/)) return has(/copy|link|scan|status/) ? '' : 'pass';
    if (has(/emirates id|\beid\b/)) return has(/copy|link|scan|status/) ? '' : 'eid';
    if (has(/labou?r|work permit/)) return '';
    if (has(/\buid\b|unified|visa (no|number|file)|file (no|number)|^visa$|residen\w+ (no|number)/)) return 'visa';
    if (has(/nationality|citizenship/)) return 'nat';
    if (has(/birth|\bdob\b/)) return 'dob';
    if (has(/mobile|phone|cell|whatsapp/)) return 'phone';
    if (has(/given name/)) return 'given'; // as printed in the passport
    if (has(/surname/)) return 'sur';
    if (has(/first name/)) return 'first';
    if (has(/last name|family name/)) return 'last';
    if (has(/^(name|full name|title|employee|employee name|staff|staff name|worker|worker name)$/)) return 'name';
    if (has(/start date|hire|hired|joined|joining/)) return 'start';
    if (has(/^(company|employer|org)$/)) return 'org';
    if (has(/job|position|designation|role/)) return 'job';
    if (has(/project|site|location/)) return 'site';
    if (has(/link|folder|url|documents/)) return 'docs';
    if (has(/^notes?$|remarks?|comments?/)) return 'note';
    return '';
  }
  const pad = n => String(n).padStart(2, '0');
  const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  function date(c, dayFirst) { // 01/28/27 is month/day/year; 28/01/2027 can only be day first
    let m, y, mo, d; c = String(c || '').trim();
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/.exec(c))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2}|\d{4})(?:\s.*)?$/.exec(c))) { y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; mo = +m[1]; d = +m[2]; if (mo > 12 || (dayFirst && d <= 12)) { const x = mo; mo = d; d = x; } }
    else if ((m = /^(\d{1,2})[\s-]([a-z]{3})[a-z]*[\s-](\d{4})$/i.exec(c))) { y = +m[3]; d = +m[1]; mo = MON.indexOf(m[2].toLowerCase()) + 1; }
    else if ((m = /^([a-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(c))) { y = +m[3]; d = +m[2]; mo = MON.indexOf(m[1].toLowerCase()) + 1; }
    else return '';
    const t = new Date(Date.UTC(y, mo - 1, d)); return t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? y + '-' + pad(mo) + '-' + pad(d) : '';
  }
  // Names as the passport prints them: capitals, single spaces. The full name is given names first, then the surname (some passports have only one of the two)
  const legal = s => String(s || '').trim().replace(/\s+/g, ' ').toUpperCase();
  const fullName = t => [t.given, t.sur].map(legal).filter(Boolean).join(' ');
  // The name in Tally is also the passport's: the last word is the surname, the rest given names
  const sameName = title => { const w = legal(title).split(' '); return w.length > 1 ? { given: w.slice(0, -1).join(' '), sur: w[w.length - 1] } : { given: w[0], sur: '' }; };
  // The everyday name, when the passport says something else ('' when they're the same)
  const goesBy = t => { const f = fullName(t); return f && letters(f) !== letters(t.title) ? t.title : ''; };
  // 2027-01-28 in digits: 'dmy' 28/01/2027, 'mdy' 01/28/2027
  function digits(iso, order) { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso || ''); return !m ? '' : (order === 'mdy' ? [m[2], m[3], m[1]] : [m[3], m[2], m[1]]).join('/'); }
  // 784199012345671 or 784 1990 1234567 1 → 784-1990-1234567-1; '' if it isn't one
  function eid(c) { c = String(c || ''); if (/^7\.84\d{12}E\+?14$/i.test(c)) c = c.replace(/E.*$/i, '').replace('.', ''); const d = c.replace(/[\s-]/g, ''); return /^784\d{12}$/.test(d) ? d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7, 14) + '-' + d.slice(14) : ''; }
  // Excel's copy (cells split by tabs) or a CSV file (by commas); a cell with a line break inside quotes
  function table(text, sep) {
    const rows = [[]]; let cur = '', q = false; const s = String(text || '').replace(/\r\n?/g, '\n');
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) { if (ch === '"' && s[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch === '\n' ? ' ' : ch; }
      else if (ch === '"' && !cur) q = true;
      else if (ch === (sep || '\t') || ch === '\n') { rows[rows.length - 1].push(cur.trim()); cur = ''; if (ch === '\n') rows.push([]); }
      else cur += ch;
    }
    rows[rows.length - 1].push(cur.trim());
    return rows.filter(r => r.some(Boolean));
  }
  /* Copied straight out of the WET Directory list in SharePoint (grid view): no headings, dates twice ("1/28/2027;2027-01-28T…"), always in
     this order. The numbers come whole this way, unlike an export opened in Excel. Its employer column is the sponsor, not WET/DULSCO,
     and its links are only half an address, so both are left out. */
  const SP_COLS = ['name', '', 'start', '', 'job', 'site', 'pass', 'passExp', 'visa', 'eid', 'visaExp', '', 'nat', '', 'dob', '', 'phone'];
  const isSp = r => r.length >= 15 && r.length <= 18 && [2, 7, 10, 14].every(i => /^(\d{1,2}\/\d{1,2}\/\d{4})?;/.test(r[i] || ''));
  const spRow = r => SP_COLS.map((k, i) => { const c = r[i] || ''; return k === 'name' ? c.replace(/_/g, ' ').trim() : c.split(';')[0].trim(); });
  /* → { rows: [{ name, org, ...fields }], bad: ['Name: what couldn't be read'], header: true if a header row was found } */
  function parse(text) {
    // The headings may sit under a title line or two (SharePoint and Excel exports)
    const heads = r => { const c = r.map(column); return c.filter(Boolean).length >= 2 && (c.includes('name') || c.includes('first') || c.includes('given')); };
    const cut = t => { const i = t.slice(0, 6).findIndex(heads); return i > 0 ? t.slice(i) : t; };
    let t = cut(table(String(text || '').replace(/^\ufeff/, ''))); const out = [], bad = []; if (!t.length) return { rows: out, bad, header: false };
    if (!heads(t[0])) { const c = cut(table(String(text).replace(/^\ufeff/, ''), ',')); if (c.length && heads(c[0])) t = c; }
    if (t.some(isSp)) { const sp = t.filter(isSp); t.filter(r => !isSp(r) && !heads(r)).forEach(r => bad.push((r[0] || 'A row') + ': couldn’t read this row')); t = [SP_COLS].concat(sp.map(spRow)); }
    const spl = t[0] === SP_COLS, cols = spl ? SP_COLS : t[0].map(column), header = spl || heads(t[0]);
    if (header) {
      const dayFirst = t.slice(1).some(r => r.some((c, i) => DATES.includes(cols[i]) && /^(1[3-9]|2\d|3[01])[\/.-]\d{1,2}[\/.-]\d{2,4}/.test(c))); // one 28/01/2027 means the whole list is day first
      t.slice(1).forEach(r => {
        const x = { name: '', org: '' };
        cols.forEach((k, i) => { if (k && r[i] && !x[k]) x[k] = r[i]; });
        ['given', 'sur'].forEach(k => { if (x[k]) x[k] = legal(x[k]); });
        x.name = x.name || [x.first || x.given, x.last || x.sur].filter(Boolean).join(' '); delete x.first; delete x.last; if (!x.name) return;
        DATES.forEach(k => { if (x[k]) { const d = /^[2-6]\d{4}(\.\d+)?$/.test(x[k]) ? new Date(Date.UTC(1899, 11, 30) + Math.floor(x[k]) * 864e5).toISOString().slice(0, 10) : date(x[k], dayFirst); // Excel keeps dates as day numbers
          if (!d) bad.push(x.name + ': date ' + x[k]); if (d) x[k] = d; else delete x[k]; } });
        if (x.eid) { const e = eid(x.eid); if (!e) bad.push(x.name + ': the Emirates ID number isn’t 15 digits starting with 784'); if (e) x.eid = e; else delete x.eid; }
        ['pass', 'visa'].forEach(k => { if (x[k] && !/\d/.test(x[k])) delete x[k]; }); // "Yes", "Received"
        if (x.pass && date(x.pass)) delete x.pass; if (x.visa && date(x.visa)) { x.visaExp = x.visaExp || date(x.visa); delete x.visa; }
        if (x.docs && !/^https?:\/\//i.test(x.docs)) delete x.docs;
        if (x.nat) x.nat = nat(x.nat);
        x.org = /dulsco/i.test(x.org) ? 'DULSCO' : /\bwet\b/i.test(x.org) ? 'WET' : '';
        out.push(x);
      });
      return { rows: out, bad, header };
    }
    t.forEach(r => {
      const x = { name: '', org: '' }, dates = [];
      r.forEach(c => {
        if (!c) { if (x.name) dates.push(''); return; }
        const d = date(c);
        if (d) dates.push(d);
        else if (eid(c)) x.eid = eid(c);
        else if (/^https?:\/\//i.test(c)) x.docs = c;
        else if (/^(WET|DULSCO)$/i.test(c)) x.org = c.toUpperCase();
        else if (/^\d{3}\/\d{4}\/[\d\/]+$/.test(c)) x.visa = c;
        else if (x.name && /^[A-Z]{1,3}\d{5,9}[A-Z]?$/i.test(c)) x.pass = c.toUpperCase();
        else if (!x.name && /[a-z]/i.test(c)) x.name = c;
        else if (x.name) x.note = c;
      });
      if (!x.name || /^name$/i.test(x.name)) return;
      if (dates[0]) x.visaExp = dates[0]; if (dates[1]) x.passExp = dates[1];
      out.push(x);
    });
    return { rows: out, bad, header };
  }
  // Who a row is about: the same name; the same letters ("Young Chul" / "Youngchul"); a one-word name that is part of the other; two words in common.
  // Each step only counts when exactly one person fits, so an unclear name is left for you instead of guessed.
  const letters = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
  const words = s => String(s || '').toLowerCase().split(/[\s_-]+/).map(letters).filter(w => w.length >= 3);
  function match(row, people) {
    const xs = people.filter(p => !row.org || (p.org || 'WET') === row.org), k = letters(row.name), W = words(row.name);
    const steps = [p => k && letters(p.title) === k, p => k && letters(fullName(p)) === k,
      p => { const P = words(p.title); return (W.length === 1 && P.includes(W[0])) || (P.length === 1 && W.includes(P[0])); },
      p => { const P = words(p.title); return W.filter(w => P.includes(w)).length >= 2; }];
    for (const f of steps) { const m = xs.filter(f); if (m.length === 1) return m[0]; if (m.length > 1) return null; }
    return null;
  }
  // Visa and Emirates ID expire on the same day. Different dates mean one was typed wrong (or an old card's date).
  const mismatch = t => !!(t.eid && t.visa && t.eid !== t.visa);
  // Every number the same way, country code first with nothing in between: +971501234567. UAE ones come in many shapes (050 123 4567, 501234567
  // from Excel without its 0, 00971…); no country code means UAE. 11 digits or more is too long for a UAE number, so it
  // already starts with its country code and only gets the +. Something that isn't a number stays as written.
  // Excel shows a long one as 9.71553E+11: with its digits cut off it's no number at all, so it counts as blank
  function phone(c) { let s = String(c || '').trim(); const e = /^\d(?:\.(\d+))?E\+?\d+$/i.exec(s); if (e) { if ((e[1] || '').length < 9) return ''; s = Number(s).toFixed(0); }
    const d = s.replace(/[\s().-]/g, '').replace(/^00/, '+').replace(/^\+9710/, '+971'); let m;
    if (/^\+\d{8,15}$/.test(d)) return d;
    if ((m = /^(?:971)?0?([2-9]\d{6,8})$/.exec(d)) || (m = /^0?(\d{7,10})$/.exec(d))) return '+971' + m[1];
    return /^[1-9]\d{10,14}$/.test(d) ? '+' + d : s; }
  // Nationality: the usual ones for the list; "Indian", "INDIA" and "IND" all become India. Anything else stays as written
  const NATS = ['Bangladesh', 'Egypt', 'India', 'Nepal', 'Pakistan', 'Philippines', 'South Korea', 'Sri Lanka', 'United States'];
  const NAT_AS = { bangladeshi: 0, bgd: 0, egyptian: 1, egy: 1, indian: 2, ind: 2, nepali: 3, nepalese: 3, npl: 3, pakistani: 4, pak: 4, filipino: 5, filipina: 5, philippine: 5, philipines: 5, phillipines: 5, philipine: 5, phl: 5, korean: 6, 'south korean': 6, korea: 6, kor: 6, 'republic of korea': 6, 'sri lankan': 7, srilanka: 7, srilankan: 7, lka: 7, american: 8, usa: 8, us: 8, 'united states of america': 8 };
  function nat(c) { const s = String(c || '').trim().replace(/\s+/g, ' '), k = s.toLowerCase().replace(/\./g, ''), i = NATS.findIndex(n => n.toLowerCase() === k); return i >= 0 ? NATS[i] : k in NAT_AS ? NATS[NAT_AS[k]] : /^k(h)?aza(k|kh)h?stan$/.test(k) ? 'Kazakhstan' : s; }
  const natList = used => [...new Set(NATS.concat((used || []).map(nat).filter(Boolean)))].sort((a, b) => a.localeCompare(b));
  /* What's missing for a person. x: { org, legal, start, job, site, visaNo, pass, passNo, eidNo, nat, dob, phone, docs }, each true, false or null (can't tell while locked).
     For DULSCO's people only their documents matter. */
  const NEED = { legal: 'legal name', passNo: 'passport number', pass: 'passport expiry', eidNo: 'Emirates ID number', docs: 'documents link', visaNo: 'visa / UID', start: 'start date', job: 'job', site: 'project', phone: 'mobile', nat: 'nationality', dob: 'date of birth' };
  const NEED_DOCS = ['legal', 'passNo', 'pass', 'eidNo', 'docs'];
  const missing = x => (x.org === 'DULSCO' ? NEED_DOCS : Object.keys(NEED)).filter(k => x[k] === false);
  /* Projects: [{ name, subs: [names] }], one level of parts (Downtown → TDF, BK, Opera). A person keeps only the name of their project or
     part (site: 'TDF'), so moving a part to another project moves its people along. */
  const PROJ0 = [{ name: 'Downtown', subs: ['TDF', 'BK', 'Opera'] }];
  const PROJ_AS = { dubaifountain: 'tdf', thedubaifountain: 'tdf', burjkhalifa: 'bk', dubaiopera: 'opera' };
  const pkey = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  // Which project a name means: { top, sub, leaf }, or null when it isn't one of them ("TDF", "Downtown - TDF" and "The Dubai Fountain" are the same)
  function place(site, tree) {
    const k = pkey(site); if (!k) return null;
    for (const p of tree) { if (pkey(p.name) === k) return { top: p.name, sub: '', leaf: p.name }; for (const n of p.subs || []) if (pkey(n) === k || pkey(p.name + n) === k) return { top: p.name, sub: n, leaf: n }; }
    return PROJ_AS[k] && PROJ_AS[k] !== k ? place(PROJ_AS[k], tree) : null;
  }
  // The saved projects plus any name people already have that isn't in there, A to Z (parts stay in your order)
  function projects(saved, used) {
    const out = (Array.isArray(saved) ? saved : PROJ0).map(p => ({ name: p.name, subs: (p.subs || []).slice() }));
    (used || []).forEach(u => { u = String(u || '').trim(); if (pkey(u) && !place(u, out)) out.push({ name: u, subs: [] }); });
    return out.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
  }
  // The Edit projects form: rows [{ was, name, up }] (up: the row it's part of, or null) → { tree, moved: { old name: new name } } or { err }.
  // was: the names before; one that's gone hands its people to the project it was part of, or to none.
  function editProjects(rows, before) {
    const seen = new Set(), tree = [], at = new Map(), moved = {};
    for (const r of rows) { const k = pkey(r.name); if (!k) return { err: 'Every project needs a name' }; if (seen.has(k)) return { err: r.name + ' is there twice' }; seen.add(k); }
    rows.filter(r => !r.up).forEach(r => { const p = { name: r.name.trim(), subs: [] }; tree.push(p); at.set(r, p); });
    for (const r of rows.filter(x => x.up)) { const p = at.get(r.up); if (!p) return { err: r.name + ' can’t be part of a part' }; p.subs.push(r.name.trim()); }
    const now = n => { const r = rows.find(x => x.was === n); return r ? r.name.trim() : null; };
    (before || []).forEach(p => { moved[p.name] = now(p.name) || ''; (p.subs || []).forEach(n => { moved[n] = now(n) || moved[p.name]; }); });
    return { tree, moved };
  }
  const api = { PROJ0, place, projects, editProjects, phone, nat, natList, NEED, missing, parse, match, date, digits, legal, fullName, sameName, goesBy, eid, column, mismatch, NUMS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyStaff = api;
})(typeof window !== 'undefined' ? window : globalThis);
