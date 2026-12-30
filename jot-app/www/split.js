// A note's text as Tally tasks. One task: the first line is the task, the rest its notes. Or one task per line.
(function (root) {
  'use strict';
  const MAX = 200;
  const bare = l => l.replace(/^\s*(?:[-*\u2022\u2013]\s+|\[[ xX]?\]\s*|\d{1,2}[.)]\s+)*/, '').trim(); // "- ", "• ", "[ ] ", "1. "
  const lines = t => String(t || '').split(/\r?\n/).map(bare).filter(Boolean);
  function one(line, rest) {
    if (line.length <= MAX) return { title: line, notes: rest };
    const cut = line.slice(0, 120), at = cut.lastIndexOf(' ');
    return { title: (at > 60 ? cut.slice(0, at) : cut) + '\u2026', notes: line + (rest ? '\n' + rest : '') }; // nothing is lost
  }
  function toTasks(text, each) {
    const ls = lines(text); if (!ls.length) return [];
    if (each) return ls.map(l => one(l, ''));
    const raw = String(text).split(/\r?\n/), i = raw.findIndex(l => bare(l));
    return [one(bare(raw[i]), raw.slice(i + 1).join('\n').trim())];
  }
  const api = { lines, toTasks };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.JotSplit = api;
})(this);
