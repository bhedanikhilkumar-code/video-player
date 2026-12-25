#!/usr/bin/env python3
"""Round 13507 (w9): the park announces in the toast, and the guard reads it there.

round9829 presses "To Watch later" and expected "Parked in Watch later: 2" on the card line. The app announces it through
toastUndo instead - app-1 line ~10177's comment says so in its own words ("one answer, on the channel that carries the Undo -
and it now carries what the card line used to add, the playlist's name and the rows the 50-cap left out"), and the sentence is
toastUndo(T("Parked in Watch later:") + " " + nWL + " (" + pl.name + ")." ...). So the card line keeps whatever it last said,
which in the drive was the add's own sentence.

Both halves move to the toast: a refused park must not carry it, and a working park must. The refusal assertions and the store
checks stay exactly as they are - the guard's subject is that a refused write is not claimed, and only the channel moved.
"""
import sys

G = 'tests/round9829-a-queue-claim-after-a-refused-write.browser.cjs'
s = open(G, encoding='utf-8').read()

# a toast recorder, installed once the page is up
anchor = """  const add = await press('Add to queue');"""
rec = """  // Round 13507 (w9): the park answers on the toast channel, so the sentences are read there. The recorder keeps the last
  // distinct sentence the toast carried, the same shape the refusal guards use.
  await p.evaluate(() => {
    window.__t9829 = [];
    setInterval(() => {
      const el = document.getElementById('vpToast');
      const t = el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (t && window.__t9829[window.__t9829.length - 1] !== t) window.__t9829.push(t);
    }, 80);
  });
  const toastText = () => p.evaluate(() => (window.__t9829 || []).join(' | '));
  const clearToasts = () => p.evaluate(() => { window.__t9829 = []; });

""" + anchor
if s.count(anchor) != 1:
    sys.exit('apply: the first press is not where this round expects it (%d)' % s.count(anchor))
s = s.replace(anchor, rec, 1)

OLD_REF = """  const later = await press('To Watch later');
  assert.equal(later.found, true, 'the To Watch later chip is on the card: ' + JSON.stringify(later.chips));
  assert.ok(!/Parked in Watch later/.test(await msg()),
    'a refused park is not announced: ' + JSON.stringify(await msg()));"""
NEW_REF = """  await clearToasts();
  const later = await press('To Watch later');
  assert.equal(later.found, true, 'the To Watch later chip is on the card: ' + JSON.stringify(later.chips));
  const refusedPark = await toastText();
  assert.ok(!/Parked in Watch later/.test(refusedPark),
    'a refused park is not announced: ' + JSON.stringify(refusedPark));"""
if s.count(OLD_REF) != 1:
    sys.exit('apply: the refused park block is not where this round expects it (%d)' % s.count(OLD_REF))
s = s.replace(OLD_REF, NEW_REF, 1)

OLD_OK = """  await press('To Watch later');
  assert.match(await msg(), /Parked in Watch later: 2/, 'and the park is announced: ' + JSON.stringify(await msg()));"""
NEW_OK = """  await clearToasts();
  await press('To Watch later');
  const saidPark = await toastText();
  assert.match(saidPark, /Parked in Watch later: 2/, 'and the park is announced on the toast: ' + JSON.stringify(saidPark));"""
if s.count(OLD_OK) != 1:
    sys.exit('apply: the working park block is not where this round expects it (%d)' % s.count(OLD_OK))
open(G, 'w', encoding='utf-8').write(s.replace(OLD_OK, NEW_OK, 1))
print('apply: both park halves read the toast')

# The lane note, for the next lane that greps plMsg and reaches for a sweep.
NOTE = 'docs/lane-notes/moments-notes-lyrics.md'
MARK = '## Round 13507 (w9): the announcement class, measured before it was swept'
TEXT = """
## Round 13507 (w9): the announcement class, measured before it was swept

The app moved a series of announcements from card lines to toasts, one sentence at a time, so guards that read the sentence
off a card element have been reading a place the app no longer writes. 61 guards reference plMsg. 27 of them assert a sentence
that also exists among the app's 842 toast string literals - and that overlap is where a sweep would have gone wrong.

Seventeen of those 27 are right and must not be touched: the app still writes "Could not save: browser storage is full or
blocked. Your latest changes may be lost - export a backup." into plMsg. It is one of only two writes into that element, so a
guard reading either the card line or the toast for that sentence is reading a place the app really speaks.

The rest: one sentence moved to a toast (the shuffle, re-pinned in 13490), one the app stopped saying (the park, re-pinned
here), one stale control label (round10177 presses "Sort A-Z"; the chip says "Sort A to Z" since round 12503), and eight guards
that already read the toast. So the class is two guards, and the measurement is what kept the other seventeen working.
"""
s = open(NOTE, encoding='utf-8').read()
if MARK not in s:
    if not s.endswith('\n'):
        s += '\n'
    s += TEXT
    open(NOTE, 'w', encoding='utf-8').write(s)
    sections = sum(1 for line in s.splitlines() if line.startswith('## '))
    IDX = 'docs/lane-notes.md'
    idx = open(IDX, encoding='utf-8').read()
    lines = idx.splitlines(True)
    row = '| [moments-notes-lyrics.md](lane-notes/moments-notes-lyrics.md) |'
    hit = [i for i, line in enumerate(lines) if line.startswith(row)]
    if len(hit) != 1:
        sys.exit('apply: the index row for moments-notes-lyrics.md is not where this round expects it (%d)' % len(hit))
    cells = lines[hit[0]].split('|')
    cells[2] = ' %d ' % sections
    lines[hit[0]] = '|'.join(cells)
    open(IDX, 'w', encoding='utf-8').write(''.join(lines))
    print('apply: lane note appended, index row -> %d' % sections)
