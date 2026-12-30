'use strict';
(() => {
  const $ = id => document.getElementById(id), call = window.__TAURI__.core.invoke;
  let v = { notes: [] }, tab = 'on', due = 0;
  const when = ms => { const d = new Date(ms), t = new Date(); return d.toDateString() === t.toDateString() ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
  function draw() {
    const q = $('q').value.trim().toLowerCase(), gone = tab === 'gone', at = n => gone ? n.gone : n.updated;
    const xs = v.notes.filter(n => !!n.gone === gone && (!q || n.text.toLowerCase().includes(q))).sort((a, b) => at(b) - at(a));
    const box = $('rows'); box.textContent = '';
    xs.forEach(n => {
      const b = el('button', 'row'); b.type = 'button'; b.dataset.color = n.color; b.title = gone ? 'Click to bring it back' : 'Click to go to it';
      b.append(el('span', 'txt', n.text.trim().slice(0, 400)), el('span', 'meta', gone ? (n.in_tally ? 'Moved to Tally ' : 'Deleted ') + when(n.gone) + '. Click to bring it back' : when(n.updated)));
      b.onclick = () => call('list_open', { id: n.id });
      box.appendChild(b);
    });
    if (!xs.length) box.appendChild(el('p', 'none', q ? 'No notes with those words' : gone ? 'Nothing deleted in the last 30 days' : 'No notes. Press Ctrl+Alt+N anywhere to jot one down.'));
    $('upd').hidden = !v.update; if (v.update) $('upd').firstElementChild.textContent = 'Jot ' + v.update + ' is ready';
    $('foot').textContent = 'Version ' + (v.version || '') + (gone ? '. Deleted notes are kept 30 days.' : '');
  }
  const load = () => call('list_get').then(x => { v = x; draw(); });
  window.jotRefresh = () => { clearTimeout(due); due = setTimeout(load, 150); };
  document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; document.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
  $('q').oninput = draw; $('new').onclick = () => call('note_new');
  $('upd').lastElementChild.onclick = () => call('update_now').catch(e => { $('upd').firstElementChild.textContent = 'Couldn\u2019t update: ' + e; });
  window.addEventListener('focus', () => { load(); $('q').focus(); }); load();
})();
