#!/usr/bin/env python3
"""Round w17: hiding a shelf row keeps the keyboard where the row was."""
import glob, sys
ANCHOR = '''      H("lpRecsMsg505").textContent = posOk ? T("Hidden. It returns if you play it again.") : T("Hidden, but its saved position could not be removed: browser storage is full or blocked.");
      render();
    }'''
NEW = '''      H("lpRecsMsg505").textContent = posOk ? T("Hidden. It returns if you play it again.") : T("Hidden, but its saved position could not be removed: browser storage is full or blocked.");
      /* Round w17: hiding a row deletes the button that had the keyboard, so focus fell to the page body and a keyboard user
         had to tab in from the top again. The row's index is read before the render that removes it, and focus goes to the
         next row's Hide - or, when that was the last row, to the shelf heading, which takes tabindex="-1" for it. */
      var keepIdx505 = -1;
      try { var liveLis505 = [].slice.call(H("lpRecs505").querySelectorAll(".pl-item"));
            keepIdx505 = liveLis505.indexOf(document.activeElement ? document.activeElement.closest(".pl-item") : null); } catch (eK505) {}
      render();
      try {
        var afterLis505 = [].slice.call(H("lpRecs505").querySelectorAll(".pl-item"));
        var next505 = afterLis505[Math.min(keepIdx505 < 0 ? 0 : keepIdx505, afterLis505.length - 1)];
        var btn505 = next505 ? next505.querySelector(".pl-del") : null;
        if (btn505) { btn505.focus(); }
        else { var head505 = H("lpRecsH505"); if (head505) { head505.setAttribute("tabindex", "-1"); head505.focus(); } }
      } catch (eF505) {}
    }'''
def main():
    files = [f for f in glob.glob('app-1.*.js') if 'keepIdx505' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w17-hide-apply: expected one app-1 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    n = text.count(ANCHOR)
    if n != 1:
        sys.exit('w17-hide-apply: anchor occurs %d times in %s' % (n, path))
    open(path, 'w', encoding='utf-8').write(text.replace(ANCHOR, NEW, 1))
    print('w17-hide-apply: patched ' + path)
if __name__ == '__main__':
    main()
