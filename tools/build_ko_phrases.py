"""Builds korean/talk.json, the 'Everyday phrases' pack, from tools/ko_phrases/*.txt.
Each line: phrase|meaning|example (optional). Lines starting with # are comments.
Written for Tally (Dec 2026): everyday spoken Korean and established slang, not textbook lines.
A phrase in two files keeps the first, with both meanings if they differ.
Order: one from each theme in turn, so each day's new cards are a mix."""
import glob, json, re, pathlib
DROP = {'애사심 아니고 회사부심', '꿀벅지', '~부심', '~러버'}
key = lambda s: re.sub(r'[\s.,!?~…]', '', s)
themes, seen = [], {}
for f in sorted(glob.glob('tools/ko_phrases/*.txt')):
    rows = []
    for l in pathlib.Path(f).read_text(encoding='utf8').splitlines():
        if not l.strip() or l.startswith('#'): continue
        p = [x.strip() for x in l.split('|')] + ['', '']
        front, back, ex = p[0], p[1], p[2]
        if front in DROP: continue
        k = key(front)
        if k in seen:
            r = seen[k]
            if back.lower() not in r[1].lower() and r[1].lower() not in back.lower(): r[1] += '; ' + back
            if ex and not r[2]: r[2] = ex
            continue
        r = [front, back, ex]; seen[k] = r; rows.append(r)
    themes.append(rows)
out = []
while any(themes):
    for t in themes:
        if t: out.append(t.pop(0))
pathlib.Path('korean/talk.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
print(len(out), 'phrases')
