/* Korean flashcards: card parsing and spaced-repetition scheduling. Pure functions, no DOM.
   Shown only where /config.js lists features: ['korean'] (api/_cfg.js: the original site by default). */
(function (root) {
  const pad = n => String(n).padStart(2, '0');
  const toISO = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDaysISO = (iso, n) => { const d = fromISO(iso); d.setDate(d.getDate() + n); return toISO(d); };
  const diffDays = (a, b) => Math.round((fromISO(a) - fromISO(b)) / 86400000);
  const MAX_IVL = 3650;

  /* One line from the add box or a pasted list:
     "어차피 = anyway | 어차피 늦었으니까 천천히 가자 #Squid Game"
     front = meaning | example #source. "=", a tab, " - " or " — " separate the Korean from the meaning. */
  function parseLine(s) {
    let t = String(s || '').replace(/^\s*ko\s*:\s*/i, '').trim();
    if (!t) return null;
    let src = '';
    const sm = t.match(/(?:^|\s)#\s*([^#|=\t]+)$/);
    if (sm) { src = sm[1].trim(); t = t.slice(0, sm.index).trim(); }
    let ex = '';
    const tab = t.split('\t');
    let front, back;
    if (tab.length > 1) { front = tab[0]; back = tab[1]; ex = tab.slice(2).join(' ').trim(); }
    else {
      const bar = t.indexOf('|');
      if (bar >= 0) { ex = t.slice(bar + 1).trim(); t = t.slice(0, bar).trim(); }
      const m = t.match(/\s*=\s*|\s+[-—–]\s+/);
      if (m) { front = t.slice(0, m.index); back = t.slice(m.index + m[0].length); } else { front = t; back = ''; }
    }
    front = (front || '').trim(); back = (back || '').trim();
    if (!front) return null;
    return { front, back, ex, src };
  }
  function parseBulk(text) {
    return String(text || '').split(/\r?\n/).map(parseLine).filter(c => c && !/^(korean|front|word|한국어)$/i.test(c.front));
  }

  /* Kindle highlights → "Korean = English" lines for the word-list box. Reads:
     the web notebook (read.amazon.com/notebook, select all and copy), the Kindle app's emailed notebook (HTML or its text),
     and a Kindle's "My Clippings.txt". Headings, locations, notes and bookmarks are dropped; romanization
     (lowercase with hyphens, or lowercase in brackets) is left out. English on its own line goes with the Korean next to it.
     → { lines: ['감사합니다 = Thank you', …], book: 'Title' or '' } */
  const HANGUL = /[ㄱ-ㆎ가-힣]/;
  function parseKindle(text) {
    let t = String(text || '').replace(/^﻿/, '');
    if (/<(div|h\d|p|br)\b/i.test(t)) t = t.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(div|p|h\d|li)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    const raw = t.split(/\r?\n/).map(x => x.replace(/\s+/g, ' ').trim());
    let book = '', skipNext = false, prevWasTitle = false;
    const keep = [];
    for (let i = 0; i < raw.length; i++) {
      const l = raw[i];
      if (!l) { continue; }
      if (/^={5,}$/.test(l)) { skipNext = false; if (raw[i + 1]) { const b = raw[i + 1]; if (!book && !HANGUL.test(b)) book = b.replace(/\s*\([^)]*\)\s*$/, ''); i++; } continue; } // clippings: the line after ===== is the book
      if (/^-?\s*your (highlight|note|bookmark)/i.test(l)) { skipNext = !/highlight/i.test(l); continue; }
      if (skipNext) { skipNext = false; continue; } // a note's or bookmark's text
      if (/^your kindle notes for:?$/i.test(l)) { prevWasTitle = true; continue; }
      if (prevWasTitle) { prevWasTitle = false; if (!book) book = l; continue; }
      if (/^(yellow|blue|pink|orange|purple)?\s*highlight\b.*(page|location|loc)/i.test(l) || /^highlight\s*\(/i.test(l) || /^(yellow|blue|pink|orange|purple) highlight\b/i.test(l)) continue;
      if (/^note\s*[-:]/i.test(l) || /^options$/i.test(l) || /^(page|location|loc\.?)\s*:?\s*[\d,–-]+$/i.test(l) || /^\d+\s+highlights?\b/i.test(l) || /^last accessed/i.test(l) || /^notebook export$/i.test(l) || /^citation\b/i.test(l)) continue;
      if (/^(by|author:?)\s/i.test(l) && !HANGUL.test(l)) continue;
      // clippings files start with the book line, without ===== before it
      if (!keep.length && !book && raw[i + 1] && /^-?\s*your (highlight|note|bookmark)/i.test(raw[i + 1])) { book = l.replace(/\s*\([^)]*\)\s*$/, ''); continue; }
      keep.push(l);
    }
    const isRoman = s => { const x = s.replace(/^[(\[]|[)\]]$/g, '').trim(); return !!x && /^[a-z'’\-\s.?!,~]+$/.test(x) && (/-/.test(x) || /^[(\[]/.test(s)); };
    const english = s => s.replace(/[(\[][a-z'’\-\s.?!,~]+[)\]]/g, ' ').split(/\s{2,}|\s[\/|]\s/).filter(x => !isRoman(x.trim())).join(' ').replace(/\s+/g, ' ').replace(/^[\s\-–—:=,;.]+|[\s\-–—:=,;]+$/g, '').trim();
    const pairs = []; let pending = '';
    keep.forEach(l => {
      if (!HANGUL.test(l)) {
        if (isRoman(l)) return;
        const en = english(l); if (!en || !/[A-Za-z]/.test(en)) return;
        const last = pairs[pairs.length - 1];
        if (last && !last.en) last.en = en; else pending = en;
        return;
      }
      // the Korean is the stretch from the first to the last Hangul letter, with its end punctuation
      const chars = [...l]; let a = chars.findIndex(c => HANGUL.test(c)), b = chars.length - 1;
      while (b > a && !HANGUL.test(chars[b])) b--;
      while (b + 1 < chars.length && /[?!.~…]/.test(chars[b + 1])) b++;
      const ko = chars.slice(a, b + 1).join('').trim();
      const rest = english(chars.slice(0, a).join('') + '  ' + chars.slice(b + 1).join(''));
      pairs.push({ ko, en: rest || pending }); pending = '';
    });
    const seen = new Set(), lines = [];
    pairs.forEach(p => { const k = p.ko.replace(/\s+/g, ''); if (!k || seen.has(k)) return; seen.add(k); lines.push(p.en ? p.ko + ' = ' + p.en : p.ko); });
    return { lines, book };
  }
  const norm = s => String(s || '').replace(/[\s.,!?~…"'“”‘’()]/g, '').toLowerCase();
  const sameFront = (a, b) => norm(a) === norm(b);

  /* Scheduling, Anki-style. srs = { due, ivl (days, 0 = still learning), ease, reps, lapses }.
     grade: 1 Again, 2 Hard, 3 Good, 4 Easy. Again keeps the card in today's session. */
  function fresh() { return { due: null, ivl: 0, ease: 2.5, reps: 0, lapses: 0 }; }
  function grade(srs, g, today) {
    const s = Object.assign(fresh(), srs || {});
    const isNew = !s.reps && !s.lapses;
    let ivl;
    if (!s.ivl) { // new or relearning after a lapse
      if (g === 1) ivl = 0;
      else if (g === 2) ivl = 1;
      else if (g === 3) ivl = isNew ? 2 : 1;
      else ivl = isNew ? 5 : 3;
    } else if (g === 1) { s.lapses++; s.ease = Math.max(1.3, s.ease - 0.2); ivl = 0; }
    else if (g === 2) { s.ease = Math.max(1.3, s.ease - 0.15); ivl = Math.max(s.ivl + 1, Math.round(s.ivl * 1.2)); }
    else if (g === 3) ivl = Math.max(s.ivl + 1, Math.round(s.ivl * s.ease));
    else { ivl = Math.max(s.ivl + 2, Math.round(s.ivl * s.ease * 1.3)); s.ease += 0.15; }
    s.ivl = Math.min(MAX_IVL, ivl);
    if (g > 1) s.reps++;
    s.ease = Math.round(s.ease * 100) / 100;
    s.due = addDaysISO(today, s.ivl);
    s.last = today;
    return s;
  }
  function ivlLabel(days) {
    if (!days) return 'again today';
    if (days < 30) return days + 'd';
    if (days < 365) return Math.round(days / 30) + 'mo';
    return (Math.round(days / 36.5) / 10) + 'y';
  }
  const isDue = (srs, today) => !!(srs && srs.due && srs.due <= today);
  const isNewCard = srs => !srs || !srs.due;

  /* Days in a row with at least one review, ending today (or yesterday, so the streak isn't lost before you've reviewed today). */
  function streak(log, today) {
    let d = (log[today] && log[today].r) ? today : addDaysISO(today, -1), n = 0;
    while (log[d] && log[d].r) { n++; d = addDaysISO(d, -1); }
    return n;
  }

  /* A pasted YouTube transcript or a subtitle file (.srt / .vtt) → the Korean lines, in order, without timestamps,
     cue numbers, sound tags like [음악] or repeats (auto-generated captions repeat lines). */
  function parseTranscript(text) {
    const out = [];
    for (let l of String(text || '').replace(/\r/g, '').split('\n')) {
      l = l.replace(/<[^>]+>/g, '').replace(/\{[^}]*\}/g, '').trim();
      if (!l || /^WEBVTT|^NOTE\b|^(Kind|Language|STYLE|REGION)\b/i.test(l) || /^\d+$/.test(l) || /-->/.test(l)) continue;
      l = l.replace(/^\(?\d{1,2}:\d{2}(?::\d{2})?\)?\s*/, '').replace(/^\d+\s*(seconds?|minutes?|초|분)(,\s*\d+\s*(seconds?|minutes?|초|분))*\s*/i, '');
      l = l.replace(/[\[(（][^\])）]*[\])）]/g, '').replace(/^[-–♪\s]+|[♪\s]+$/g, '').replace(/\s+/g, ' ').trim();
      if (!l || !HANGUL.test(l)) continue;
      if (out.length && out[out.length - 1] === l) continue;
      out.push(l);
    }
    return out;
  }

  /* A word as it appears in a sentence → the forms a dictionary would list it under, best guess first.
     의혹이 → 의혹, 제기됐다 → 제기되다, 발표했다 → 발표하다, 새로운 → 새롭다, 갔어 → 가다. Heuristic: the caller keeps the first that's in its dictionary. */
  const SB = 0xAC00, J = 28, V = 21;
  const split = ch => { const c = ch.charCodeAt(0) - SB; return c < 0 || c > 11171 ? null : { l: Math.floor(c / (J * V)), v: Math.floor(c / J) % V, t: c % J }; };
  const join = (l, v, t) => String.fromCharCode(SB + (l * V + v) * J + t);
  const PARTICLES = ['에서는', '에게서', '한테서', '으로는', '이라고', '라고', '에서', '에게', '한테', '께서', '으로', '까지', '부터', '처럼', '보다', '이나', '이랑', '만큼', '마다', '밖에', '조차', '이', '가', '을', '를', '은', '는', '의', '에', '로', '와', '과', '도', '만', '랑', '나', '요'];
  const ENDINGS = ['었습니다', '았습니다', '였습니다', '했습니다', '습니다', 'ㅂ니다', '었어요', '았어요', '였어요', '했어요', '어요', '아요', '해요', '었다', '았다', '였다', '했다', '었어', '았어', '였어', '했어', '어서', '아서', '해서', '으면', '면서', '지만', '는데', '은데', '니까', '으니까', '려고', '으려고', '고', '게', '지', '다', '어', '아', '해', '며', '면', '는', '은', '을', '기', '음'];
  // a contracted last syllable back to its plain stem: 했→하, 됐→되, 봤→보, 왔→오, 줬→주, 졌→지, 갔→가
  function unContract(ch) {
    const j = split(ch); if (!j) return [];
    const base = j.t === 20 ? 0 : j.t, out = []; // ㅆ (past) dropped
    if (j.t !== 20 && j.t !== 0) return out;
    const V2 = { 1: [0], 10: [11], 9: [8], 14: [13], 6: [20], 4: [4], 0: [0] }; // ㅐ→ㅏ(하), ㅙ→ㅚ(되), ㅘ→ㅗ, ㅝ→ㅜ, ㅕ→ㅣ, ㅓ, ㅏ
    for (const v of (V2[j.v] || [])) out.push(join(j.l, v, base));
    return out;
  }
  function stems(word) {
    const w = String(word || '').replace(/[^가-힣]/g, ''); if (!w) return [];
    const out = [], add = x => { if (x && !out.includes(x)) out.push(x); };
    add(w);
    for (const p of PARTICLES) if (w.length > p.length && w.endsWith(p)) add(w.slice(0, -p.length));
    for (let i = w.length; i >= Math.max(1, Math.ceil(w.length / 2)); i--) { // never cut a word down to less than half
      const pre = w.slice(0, i), last = pre[pre.length - 1], head = pre.slice(0, -1);
      if (i < w.length) add(pre + '다');
      for (const u of unContract(last)) { add(head + u + '다'); }
      const j = split(last);
      if (j && (j.t === 4 || j.t === 8)) add(head + join(j.l, j.v, 0) + '다'); // 간 → 가다, 할 → 하다
      if (j && j.l === 11 && j.v === 13 && head) { const h = split(head[head.length - 1]); if (h && !h.t) add(head.slice(0, -1) + join(h.l, h.v, 17) + '다'); } // 새로운 → 새롭다 (ㅂ)
      if (j && j.l === 11 && j.v === 14 && head) { const h = split(head[head.length - 1]); if (h && !h.t) add(head.slice(0, -1) + join(h.l, h.v, 17) + '다'); } // 어려워 → 어렵다
      if (i < w.length && i >= 2) add(pre);
    }
    for (const e of ENDINGS) if (w.length > e.length && w.endsWith(e)) add(w.slice(0, -e.length) + '다');
    return out;
  }

  const api = { stems, parseLine, parseBulk, parseTranscript, parseKindle, sameFront, fresh, grade, ivlLabel, isDue, isNewCard, streak, addDaysISO, diffDays };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TallyKo = api;
})(typeof window !== 'undefined' ? window : globalThis);
