#!/usr/bin/env python3
"""Round NNNNN (w29): the add-to-queue note is read back from the store, so two tabs cannot both claim the add."""
import glob, sys, os
root = sys.argv[1] if len(sys.argv) > 1 else '.'
files = sorted(glob.glob(os.path.join(root, 'app-1.*.js')))
assert len(files) == 1, files
f = files[0]
s = open(f, encoding='utf-8', errors='replace').read()
if 'Round 16599' in s:
    print('fix already present in ' + f); sys.exit(0)
anchor = 'lib.queue.push(itQ7379);'
i = s.find(anchor); assert i > 0, 'anchor not found'
tail = 'if (okLib7432_3 !== false) toast(T("Added 1 video to the queue."));'
j = s.find(tail, i); assert j > i, 'tail not found'
new = '''// Round 16625: the row carries the token of the tab that wrote it, and the note is read back from the store - so two
      // tabs adding the same video in the same instant cannot both say "Added". The tab whose write the store kept says
      // it and drops the token; the other says the video was already there.
      var freshQ16625 = null;
      try { var rawQ16625 = localStorage.getItem(LIB_KEY); freshQ16625 = rawQ16625 ? JSON.parse(rawQ16625) : null; } catch (eQ16625) { freshQ16625 = null; }
      if (freshQ16625 && Array.isArray(freshQ16625.queue) && findIn(freshQ16625.queue, item.id) >= 0) { toast(T("Already in the queue - nothing new was added.")); return; }
      var tokQ16625 = String(Date.now()) + "-" + Math.random().toString(36).slice(2);
      itQ7379.qadd16625 = tokQ16625;
      lib.queue.push(itQ7379);
      resetShuffle(); var okLib7432_3 = saveLib(); renderLib();
      if (okLib7432_3 === false) return;
      setTimeout(function () {
        var backQ16625 = null;
        try { var rawB16625 = localStorage.getItem(LIB_KEY); backQ16625 = rawB16625 ? JSON.parse(rawB16625) : null; } catch (eB16625) { backQ16625 = null; }
        var rowQ16625 = null;
        if (backQ16625 && Array.isArray(backQ16625.queue)) { for (var iQ16625 = 0; iQ16625 < backQ16625.queue.length; iQ16625++) { if (backQ16625.queue[iQ16625] && backQ16625.queue[iQ16625].id === item.id) { rowQ16625 = backQ16625.queue[iQ16625]; break; } } }
        if (rowQ16625 && rowQ16625.qadd16625 === tokQ16625) {
          for (var jQ16625 = 0; jQ16625 < lib.queue.length; jQ16625++) { if (lib.queue[jQ16625] && lib.queue[jQ16625].id === item.id) { delete lib.queue[jQ16625].qadd16625; } }
          saveLib(); renderLib();
          toast(T("Added 1 video to the queue."));
        } else {
          for (var kQ16625 = 0; kQ16625 < lib.queue.length; kQ16625++) { if (lib.queue[kQ16625] && lib.queue[kQ16625].id === item.id) { delete lib.queue[kQ16625].qadd16625; } }
          toast(T("Already in the queue - nothing new was added."));
        }
      }, 120);'''
s = s[:i] + new + s[j + len(tail):]
open(f, 'w', encoding='utf-8', newline='\n').write(s)
print('patched ' + f)
