#!/usr/bin/env python3
"""Round w17: after a row is removed, the keyboard lands on a safe control, and a held key cannot delete again."""
import glob, sys

A_OLD = '''    var act9009 = target9009.querySelector(".lib-act") || target9009.querySelector("button");'''
A_NEW = '''    /* Round w17: the row's own open/title button takes the keyboard, never the destructive chip - after a removal the
       key that is still under the finger must not land on another Remove. */
    var act9009 = target9009.querySelector(".lib-open") || target9009.querySelector(".lib-act") || target9009.querySelector("button");'''

B_OLD = '''        var btn505 = next505 ? next505.querySelector(".pl-del") : null;'''
B_NEW = '''        var btn505 = next505 ? (next505.querySelector(".pl-acts .chip") || next505.querySelector(".pl-del")) : null;'''

D_OLD = """      var target9008 = left9008[Math.min(idx, left9008.length - 1)];
      var act9008 = target9008.querySelector(".lib-act") || target9008.querySelector("button");"""
D_NEW = """      var target9008 = left9008[Math.min(idx, left9008.length - 1)];
      /* Round w17: the row that takes the removed row's place hands the keyboard to its own open/title control. Landing on
         its Remove chip made a second press delete a second row, which was never the intent. */
      var act9008 = target9008.querySelector(".lib-open") || target9008.querySelector(".lib-act") || target9008.querySelector("button");"""
C_OLD = '''  function focusRow9009(ul, idx) {'''
C_NEW = '''  /* Round w17: a key that is held down repeats, and a repeated Enter on a destructive chip removed row after row. The
     repeat is swallowed before the button sees it; a single press is untouched. The guard cannot make a browser repeat a
     key, so this path is covered by hand (hold Enter on a Remove chip: one row goes, the rest stay). */
  document.addEventListener("keydown", function (ev) {
    if (!ev.repeat || (ev.key !== "Enter" && ev.key !== " " && ev.key !== "Spacebar")) return;
    var t = ev.target;
    if (t && t.closest && t.closest(".lib-act, .pl-del")) { ev.preventDefault(); ev.stopPropagation(); }
  }, true);
  function focusRow9009(ul, idx) {'''

def main():
    files = [f for f in glob.glob('app-1.*.js') if 'never the intent' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w17-safe-apply: expected one app-1 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    for old, new, name in ((A_OLD, A_NEW, 'A'), (B_OLD, B_NEW, 'B'), (C_OLD, C_NEW, 'C'), (D_OLD, D_NEW, 'D')):
        n = text.count(old)
        if n != 1:
            sys.exit('w17-safe-apply: anchor %s occurs %d times in %s' % (name, n, path))
        text = text.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(text)
    print('w17-safe-apply: patched ' + path)
if __name__ == '__main__':
    main()
