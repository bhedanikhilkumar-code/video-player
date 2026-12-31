#!/usr/bin/env python3
"""Round 16853 (w29): the Watch later undo revives the row before the save, so a drop mark the store carried cannot take it again."""
import glob, os, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
old = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
assert len(old) == 1, old
path = old[0]
s = open(path, encoding='utf-8').read()
target = 'lib.later = vpRowUndo9912(snapLat, "later", item, function () { return lib.later; });'
assert s.count(target) == 1, s.count(target)
note = ('/* Round 16853 (w29): the undo put the row back in this tab, but the removal\'s own drop mark - which the other '
        'tab\'s save carried into the store - was read back by the save\'s merge and dropped the row again, so a Watch '
        'later row the undo restored was lost on the next save: it drew, the head counted it, and a reload was missing it. '
        'The row is revived before the save, the way the queue and history undos do it. */ '
        'if (typeof libDropClear7472 === "function") libDropClear7472([item.id]); '
        'if (typeof libDropListClear7472 === "function") libDropListClear7472("later", [item.id]); '
        'if (typeof libRevive7472 === "function") libRevive7472([item.id]); ')
s = s.replace(target, note + target)
open(path, 'w', encoding='utf-8', newline='\n').write(s)
print('patched ' + os.path.basename(path))
