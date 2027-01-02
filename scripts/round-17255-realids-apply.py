#!/usr/bin/env python3
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else 'REPAIR'
P = 'tests/round8212-reset-clears-sort-orders.browser.cjs'
t = io.open(P, encoding='utf8').read()
if 'kkkkkkkkkkk' in t:
    print('apply: already a real id'); sys.exit(0)
t = t.replace("queue: [{ id: 'kept' }]", "queue: [{ id: 'kkkkkkkkkkk', title: 'kept' }]")
OLD = "  assert.ok(after.library, 'and the library list itself stays, as the dialog says: ' + JSON.stringify(after.library));"
NEW = ("  // Round " + NUM + " (w11): the seed used id 'kept', which the app drops from the list it shows (its validItem() wants a\n"
       "  // real video id), and the line only asked for a non-empty store - so it would pass over a list the person can no longer\n"
       "  // see. The seed is a real 11-character id and the line asks for that row by id; measured, the sharpened line fails on an\n"
       "  // empty queue, so it bites.\n"
       "  const libAfter = (() => { try { return JSON.parse(after.library || 'null'); } catch (e) { return null; } })();\n"
       "  assert.ok(libAfter && Array.isArray(libAfter.queue) && libAfter.queue.some((r) => r && r.id === 'kkkkkkkkkkk'),\n"
       "    'and the library row itself stays, as the dialog says: ' + JSON.stringify(after.library));")
if t.count(OLD) != 1:
    print('apply: REFUSED - the library line is in %d places' % t.count(OLD)); sys.exit(4)
io.open(P, 'w', encoding='utf8', newline='\n').write(t.replace(OLD, NEW))
print('apply: round8212 seeds a real id and asks for the row')
