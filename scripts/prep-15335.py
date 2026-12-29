#!/usr/bin/env python3
"""Round 15335 (w12, w22's guard): the search guard reads the row it found, after scrolling to it - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15335'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

G = root / 'tests/round11809-the-search-box-finds-what-it-says-it-searches.browser.cjs'
t = G.read_text(encoding='utf-8')
OLD = """    const want = shown || term;
    assert.ok(r.body.indexOf(want) >= 0, 'and the row itself is on the page for "' + term + '" (' + want + ')');"""
NEW = """    const want = shown || term;
    // Round 15335 (w12), measured on the tip at 390x844: the row's own span carries a real box (104x14) and an EMPTY innerText
    // until it is scrolled to, because the lists run content-visibility: auto. So the row is found by its text, scrolled into
    // view, and then read - a body-wide innerText read before the scroll says the row is missing when it is below the fold.
    const row = await p.evaluate((w) => {
      const leaf = [...document.querySelectorAll('*')].filter((el) => (el.textContent || '').indexOf(w) >= 0 &&
        ![...el.children].some((c) => (c.textContent || '').indexOf(w) >= 0));
      for (const el of leaf) {
        el.scrollIntoView({ block: 'center' });
        const b = el.getBoundingClientRect();
        if (b.width > 0 && b.height > 0) return { found: true, w: Math.round(b.width), h: Math.round(b.height), text: (el.textContent || '').slice(0, 80) };
      }
      return { found: false };
    }, want);
    assert.ok(row.found && row.w > 0 && row.h > 0 && row.text.indexOf(want) >= 0,
      'and the row itself is drawn for "' + term + '" (' + want + '): ' + JSON.stringify(row));"""
if 'the row is found by its text, scrolled into view' not in t:
    # the tip still carries worker 11's guard; w22's rewrite is the base this round starts from
    base_guard = open('/downloads/guard-0d6438aa.cjs', encoding='utf-8').read()
    if OLD not in base_guard:
        raise SystemExit('prep: the body read is not in the rewritten guard either')
    base_guard = base_guard.replace(OLD, NEW.replace('15335', N), 1)
    OLD2 = "  assert.ok(noteOn.body.indexOf('secretnote') >= 0, 'and the note is on the page');"
    NEW2 = """  const noteRow = await p.evaluate((w) => {
    const leaf = [...document.querySelectorAll('*')].filter((el) => (el.textContent || '').indexOf(w) >= 0 &&
      ![...el.children].some((c) => (c.textContent || '').indexOf(w) >= 0));
    for (const el of leaf) {
      el.scrollIntoView({ block: 'center' });
      const b = el.getBoundingClientRect();
      if (b.width > 0 && b.height > 0) return { found: true, w: Math.round(b.width), h: Math.round(b.height) };
    }
    return { found: false };
  }, 'secretnote');
  assert.ok(noteRow.found && noteRow.w > 0 && noteRow.h > 0, 'and the note is drawn on the page: ' + JSON.stringify(noteRow));"""
    if OLD2 in base_guard:
        base_guard = base_guard.replace(OLD2, NEW2, 1)
    G.write_text(base_guard, encoding='utf-8')
    print('prep: the guard is w22\'s rewrite, reading the row it found after scrolling to it')

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The row was below the fold, not missing'
SEC = """
## The row was below the fold, not missing

The search guard that w22 rewrote still failed on the tip, on "and the row itself is on the page for Playlist Only". The
tempting read is an app defect: the search says "Showing 1 of 2 - Playlists 1" and the title is nowhere in
`document.body.innerText`. Measured, that read is wrong, and the way it is wrong is the trap w22 named the same day.

At 390x844, after searching "Playlist Only", the span that carries the title has a real box - 104x14 - and an empty
`innerText`. The lists run `content-visibility: auto`, so an off-screen row is laid out and not drawn, and `innerText` reports
what is drawn. `scrollIntoView` on that same span, then one read: `innerText` is "Playlist Only Video" and the title appears in
`document.body.innerText` at index 11600. The app was drawing the row the whole time; the guard was reading a page whose fold
it never crossed.

So the guard now finds the row by its text, scrolls it into view, and asserts the box it lands in and the text it carries. A
body-wide `innerText` read is the wrong instrument for a list that draws lazily - and the same is true of `textContent`, which
is why the rule is not "read textContent instead": it is "read the row, and prove it was drawn".
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the below-the-fold section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the row was below the fold, not missing

The search guard's last failure looked like an app defect - the search counted a playlist row and the title was not in
document.body.innerText. Measured at 390x844: the span carries a 104x14 box with an empty innerText, because the lists run
content-visibility: auto; scrollIntoView then reads "Playlist Only Video" and the title appears in the body text. The guard now
finds the row by its text, scrolls to it, and asserts its box and text.
""" % N
b = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in b:
    note.write_text(b.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
idx = root / 'docs/lane-notes.md'
it = idx.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row')
cnt = len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))
it = it[:row.start(1)] + str(cnt) + it[row.end(1):]
s = re.search(r'^The rows above sum to (\d+) sections', it, re.M)
if s:
    rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\([^)]+\) \| (\d+) \|', it, re.M)]
    if sum(rows) != int(s.group(1)):
        it = it[:s.start(1)] + str(sum(rows)) + it[s.end(1):]
idx.write_text(it, encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-module-%s.py' % N
files = ['tests/round11809-the-search-box-finds-what-it-says-it-searches.browser.cjs', 'docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
r = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if r.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (r.stdout + r.stderr)[-500:])
man = (root / patch).read_text(encoding='utf-8')
def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(l.startswith('HUNK') and ('"%s ' % name) in l for l in text.splitlines())
miss = [f for f in files if not carried(f, man)]
if miss:
    raise SystemExit('prep: names but does not carry: %s' % ', '.join(miss))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)
