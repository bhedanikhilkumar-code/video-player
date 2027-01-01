#!/usr/bin/env python3
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else 'REPAIR'
P = 'tests/round14370-a-wrong-shaped-library-store-is-copied-and-reported.browser.cjs'
t = io.open(P, encoding='utf8').read()
if 'abc123abc12' in t:
    print('apply: already a real id'); sys.exit(0)
OLD_ID = "const good = JSON.stringify({ queue: [{ id: 'abc123', title: 'Saved video' }], favs: [], later: [], hist: [] });"
NEW_ID = "const good = JSON.stringify({ queue: [{ id: 'abc123abc12', title: 'Saved video' }], favs: [], later: [], hist: [] });"
OLD_ROWS = ("  const rows = await p.evaluate(() => document.querySelectorAll('#queueList li, #queueList .lib-item').length);\n"
            "  assert.ok(rows > 0, 'the healthy store is still read into the queue, got ' + rows + ' row(s)');")
NEW_ROWS = ("  // Round " + NUM + " (w11): this counted '#queueList li', and the empty state draws li elements too. Measured with the app\n"
            "  // mutated so the queue is provably empty, the line still read 2 rows and passed - and its own seed used id 'abc123', which\n"
            "  // the app drops, so the queue was empty on the clean tree as well. The seed is a real 11-character id now and the line\n"
            "  // asks for the row itself: one .lib-item and the seeded title on screen, neither of which the empty state can supply.\n"
            "  const rows = await p.evaluate(() => ({ items: document.querySelectorAll('#queueList .lib-item').length, text: (document.getElementById('queueList') || {}).textContent || '' }));\n"
            "  assert.ok(rows.items === 1 && /Saved video/.test(rows.text), 'the healthy store is still read into the queue, got ' + JSON.stringify(rows));")
for old in (OLD_ID, OLD_ROWS):
    if t.count(old) != 1:
        print('apply: REFUSED - anchor in %d places' % t.count(old)); sys.exit(4)
t = t.replace(OLD_ID, NEW_ID).replace(OLD_ROWS, NEW_ROWS)
io.open(P, 'w', encoding='utf8', newline='\n').write(t)
print('apply: the guard asks for the queue row')
