#!/usr/bin/env python3
"""Round <N> (w30): dismissing a note gives the keyboard back its place.

Measured on the tip, 390x844, local boot: tab to the note's close button (#vpToastClose),
press Enter - the note is removed and focus falls to <body>, so the next Tab starts at the
top of the page. The dialog beside it is fine (#secAllDlg returns focus to #secAllOpen).

This is the fix in the page's own inline script: remember the last element focused outside a
note, and when a note's close control is used and focus has fallen to <body>, put it back.
Idempotent: a second run says "already applied".
"""
import sys, io

MARK = "/* w30-focus-restore: dismissing a note gives the keyboard back its place */"
BLOCK = """<script>
%s
(function () {
  var stack = [];
  function inNote(el) {
    if (!el || !el.closest) return false;
    return !!el.closest("#vpToastClose, #ux-toast, [class*='vp-toast'], [id*='toast']");
  }
  function usable(el) {
    if (!el || el === document.body || !document.contains(el) || el.disabled) return false;
    if (inNote(el)) return false;
    return el.offsetParent !== null || el.getClientRects().length > 0;
  }
  document.addEventListener("focusin", function (e) {
    var t = e.target;
    if (!t || t === document.body || inNote(t)) return;
    stack = stack.filter(function (x) { return x !== t; });
    stack.push(t);
    if (stack.length > 8) stack.shift();
  }, true);
  function restore() {
    if (usable(document.activeElement)) return;
    for (var i = stack.length - 1; i >= 0; i--) {
      if (!usable(stack[i])) continue;
      try { stack[i].focus(); } catch (e) {}
      if (document.activeElement === stack[i]) return;
    }
  }
  /* The control that had focus is removed with the note, card or row it lived in, so the check
     looks again over a few beats rather than once, and it only acts when focus has actually
     landed nowhere - an ordinary repaint, or a dialog handing focus back itself, is left alone.
     A candidate that is no longer visible (the button that hid its own card) is skipped. */
  function soon() { [0, 30, 120, 300].forEach(function (ms) { setTimeout(restore, ms); }); }
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("button") : null;
    if (b) soon();
  }, true);
  document.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target && e.target.closest && e.target.closest("button")) soon();
  }, true);
  window.__w30FocusRestore = 4;
})();
</script>
""" % MARK


def main(path):
    src = io.open(path, encoding="utf-8").read()
    if MARK in src:
        print("w30-focus-restore: already applied")
        return 0
    i = src.rfind("</body>")
    if i < 0:
        print("w30-focus-restore: no </body> in %s" % path)
        return 1
    io.open(path, "w", encoding="utf-8").write(src[:i] + BLOCK + src[i:])
    print("w30-focus-restore: applied before </body> in %s" % path)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1] if len(sys.argv) > 1 else "index.html"))
