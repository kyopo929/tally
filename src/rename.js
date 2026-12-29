/* Renaming a person (or anything in [[ ]]) everywhere it's written. Pure text functions, no DOM: the window is in src/app.js
   (a name's page → Rename…), the tests in tests/rename.test.js.

   o: { names: the name and what else means the same person (["Manuel Reyes", "Manuel"]), others: every other linked name,
        plain: false when only [[Name]] counts (Auto-link off for that page) } */
(function (root) {
  const escRe = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const NOT_NAME = /^(I|Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|Sat|Sun|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|[A-Z]{2,}|(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day|January|February|March|April|June|July|August|September|October|November|December)$/;
  // Where the name is written: [{ at, len, link, unsure }]. unsure: another capitalized word follows ("Manuel Torres"), so it may be somebody else
  function find(text, o) {
    text = String(text || ''); const out = [], lows = o.names.map(n => n.toLowerCase()), names = o.names.slice().sort((a, b) => b.length - a.length);
    const after = end => { const m = /^ ([A-Z][A-Za-z'’-]+)/.exec(text.slice(end)); return !!(m && !NOT_NAME.test(m[1])); };
    const taken = []; let m;
    const link = /\[\[([^\[\]\n]{1,60})\]\]/g;
    while ((m = link.exec(text))) { taken.push([m.index, m.index + m[0].length]); if (lows.includes(m[1].trim().toLowerCase())) out.push({ at: m.index, len: m[0].length, link: true, unsure: after(m.index + m[0].length) }); }
    if (o.plain === false) return out;
    const url = /\S*(?:@|:\/\/|www\.)\S*/g; while ((m = url.exec(text))) taken.push([m.index, m.index + m[0].length]); // web and email addresses stay as they are
    // other people's names that contain this one ("Juan Manuel", "Manuel Torres") aren't this one
    (o.others || []).forEach(n => { if (!names.some(x => n.toLowerCase().includes(x.toLowerCase())) || lows.includes(n.toLowerCase())) return; const re = new RegExp('(?<![A-Za-z0-9_])' + escRe(n) + '(?![A-Za-z0-9_])', 'g'); let k; while ((k = re.exec(text))) taken.push([k.index, k.index + k[0].length]); });
    names.forEach(n => {
      const re = new RegExp('(?<![A-Za-z0-9_])' + escRe(n) + '(?![A-Za-z0-9_])', /^[a-z]/.test(n) ? 'gi' : 'g'); let k;
      while ((k = re.exec(text))) { const a = k.index, b = a + k[0].length; if (taken.some(([x, y]) => a < y && b > x)) continue; taken.push([a, b]); out.push({ at: a, len: b - a, link: false, unsure: after(b) }); }
    });
    return out.sort((a, b) => a.at - b.at);
  }
  // The same text with the new name. "Manuel Reyes" written out already stays one name, not "Manuel Reyes Reyes"
  function swap(text, to, o) {
    text = String(text || ''); let out = '', last = 0;
    find(text, o).forEach(h => {
      const was = text.slice(h.at, h.at + h.len).replace(/^\[\[\s*|\s*\]\]$/g, ''), rest = to.toLowerCase().startsWith(was.toLowerCase() + ' ') ? to.slice(was.length) : ''; let end = h.at + h.len;
      if (rest && text.slice(end, end + rest.length).toLowerCase() === rest.toLowerCase() && !/[A-Za-z0-9_]/.test(text[end + rest.length] || '')) end += rest.length;
      out += text.slice(last, h.at) + (h.link ? '[[' + to + ']]' : to); last = end;
    });
    return out + text.slice(last);
  }
  // unsure, unless the word after it is the rest of the new name
  const doubt = (text, to, o) => { const hs = find(text, o); if (!hs.length || !hs.every(h => h.unsure)) return false; return !hs.some(h => { const w = text.slice(h.at + h.len).trim().split(/[^A-Za-z'’-]/)[0]; return to && to.split(/\s+/).slice(1).some(x => x.toLowerCase() === w.toLowerCase()); }); };
  // A usable name, or why not
  function check(to, from) { to = String(to || '').trim().replace(/\s+/g, ' '); if (!to) return { err: ' ' }; if (/[\[\]]/.test(to)) return { err: 'No brackets in the name' }; if (to.length > 60) return { err: 'That’s too long (60 letters at most)' }; if (to === from) return { err: ' ' }; return { to }; }
  const api = { find, swap, doubt, check };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyRename = api;
})(typeof window !== 'undefined' ? window : globalThis);
