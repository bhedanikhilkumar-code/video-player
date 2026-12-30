#!/usr/bin/env python3
"""Round w30, sixth round: Remove takes the row out of the queue.

Run from the tree root. It edits app-1 in place; the prep then relinks it (scripts/vp-relink.cjs).

One edit, in the queue row's Remove handler (paintQueue12471): a row this tab added moments ago is still in the
"written fresh" set, and saveLib's merge keeps a fresh row even when this tab no longer holds it - so Remove put the
video straight back at the end of the queue while the note said it was gone. The removal now says so before the save,
through the helper the shelf already uses for the same case (libWroteDrop7472).
"""
import glob
import sys

files = [f for f in glob.glob('app-1.*.js')]
if len(files) != 1:
    sys.exit('w30-queue-remove-apply: expected one app-1 bundle, found %r' % files)
path = files[0]
s = open(path, encoding='utf-8').read()

OLD = '      var okLib7435_1 = saveLib(); paintQueue12471();'
NEW = ('      /* Round w30: a row this tab added moments ago is still in the "written fresh" set, and the save\'s merge keeps a\n'
       '         fresh row even when this tab no longer has it - so Remove put the video straight back at the end of the queue\n'
       '         while the note said it was gone. A deliberate removal says so before the save, the same way a shelf row taken\n'
       '         back after Restore picked does (libWroteDrop7472). */\n'
       '      if (typeof libWroteDrop7472 === "function") libWroteDrop7472([item.id]);\n'
       '      var okLib7435_1 = saveLib(); paintQueue12471();')

if NEW in s:
    print('w30-queue-remove-apply: already applied to %s' % path)
    raise SystemExit(0)
if s.count(OLD) != 1:
    sys.exit('w30-queue-remove-apply: the anchor matched %d times - the bundle moved' % s.count(OLD))
s = s.replace(OLD, NEW, 1)
open(path, 'w', encoding='utf-8').write(s)
print('w30-queue-remove-apply: edited %s' % path)
