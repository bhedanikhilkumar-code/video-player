#!/usr/bin/env python3
"""Round w30, second round: a panel that opens takes the next Tab.

Run from the tree root on a base that already carries the first w30 round (the storage check's live region). It edits
the base bundle in place; the prep then relinks it (scripts/vp-relink.cjs).

The anchor is the end of pair() in the round-12454 block: the panel gets its region role and its name there, which is
the same place that knows the button and the panel together.
"""
import glob
import sys

ANCHOR = '''      panel.setAttribute("role", "region");
      panel.setAttribute("aria-labelledby", btn.id);
    }
  }'''

FOCUS = '''      panel.setAttribute("role", "region");
      panel.setAttribute("aria-labelledby", btn.id);
    }
    /* Round w30: the panel is where the answer is, and the next Tab skipped it - the panels sit after the whole
       row, so Tab went to the next chip and a keyboard user had to walk the rest of the row to reach what they had
       just opened (measured: 10 of these 11 panels). The panel now takes focus when it opens, the way the page's own
       section links hand focus to the section they name, so the next Tab continues inside it. Only when the person
       is still on the button: a click that moved focus somewhere else is not ours to undo. */
    if (!btn.__w30focus) {
      btn.__w30focus = true;
      btn.addEventListener("click", function () {
        setTimeout(function () {
          var pnl = document.getElementById(PAIRS[btn.id]);
          if (!pnl || pnl.hidden || !pnl.getClientRects().length) return;
          if (!pnl.hasAttribute("tabindex")) pnl.setAttribute("tabindex", "-1");
          if (document.activeElement === btn) { try { pnl.focus(); } catch (e) {} }
        }, 0);
      });
    }
  }'''


def main():
    files = [f for f in glob.glob('app-1.*.js') if '__w30focus' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w30-focus-apply: expected one app-1 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    n = text.count(ANCHOR)
    if n != 1:
        sys.exit('w30-focus-apply: the pair() anchor occurs %d times in %s' % (n, path))
    open(path, 'w', encoding='utf-8').write(text.replace(ANCHOR, FOCUS, 1))
    print('w30-focus-apply: patched ' + path)


if __name__ == '__main__':
    main()
