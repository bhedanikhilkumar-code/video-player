#!/usr/bin/env python3
"""Round w30, seventh round: the undo puts the queue row back where it was.

Run from the tree root. It edits app-1 in place; the prep then relinks it (scripts/vp-relink.cjs).

One edit, in the queue row's Undo callback (paintQueue12471): the undo already works out the row's old index, but the
save that follows merges this tab's list against the store, and the store's positions were compacted by the removal -
so the row that was second came back last while the note said "Queue restored". In a queue the order is the play order,
so that is not a restore. If the order the undo asked for did not survive the save, it is asked for once more, after the
save that made this tab's baseline the store it just wrote.
"""
import glob
import sys

files = [f for f in glob.glob('app-1.*.js')]
if len(files) != 1:
    sys.exit('w30-undo-place-apply: expected one app-1 bundle, found %r' % files)
path = files[0]
s = open(path, encoding='utf-8').read()

OLD = '      lib.queue = vpRowUndo9912(snapQ, "queue", item, function () { return lib.queue; }); qPos = snapP; qAfter = snapA; saveLib(); paintQueue12471();'
NEW = ('      var backW30 = vpRowUndo9912(snapQ, "queue", item, function () { return lib.queue; });\n'
       '      lib.queue = backW30; qPos = snapP; qAfter = snapA; saveLib();\n'
       '      /* Round w30: the save\'s merge compacts positions, so a row put back in the middle came back at the END of the\n'
       '         queue while the note said "Queue restored" - the order is the play order, so that is a lie. If the order the\n'
       '         undo asked for did not survive the save, it is asked for once more: after that save this tab\'s baseline is the\n'
       '         store it just wrote, and the merge keeps a row this tab moved at this tab\'s own place. */\n'
       '      if (lib.queue.map(function (x) { return x.id; }).join(",") !== backW30.map(function (x) { return x.id; }).join(",")) {\n'
       '        lib.queue = backW30.slice(); saveLib();\n'
       '      }\n'
       '      paintQueue12471();')

if NEW in s:
    print('w30-undo-place-apply: already applied to %s' % path)
    raise SystemExit(0)
if s.count(OLD) != 1:
    sys.exit('w30-undo-place-apply: the anchor matched %d times - the bundle moved' % s.count(OLD))
s = s.replace(OLD, NEW, 1)
open(path, 'w', encoding='utf-8').write(s)
print('w30-undo-place-apply: edited %s' % path)
