#!/usr/bin/env python3
"""Round w17: an undo that finishes after the reload says what came back and keeps the keyboard on that row."""
import glob, sys

HELPERS = '''  /* Round w17: the undo a reload finishes put the rows back in silence and left the keyboard on the page body - a screen
     reader heard nothing, and the next Tab started again at the top of the page. The sentence the boot has to say is now
     said in a live region that exists before its words do, and the keyboard goes back to the row that came back. */
  function vpUndoSaid13901(words, after) {
    var text = "";
    try { text = (typeof T === "function" ? T(words) : words) || words || ""; } catch (e) { text = String(words || ""); }
    if (!text) return;
    setTimeout(function () {
      var region = document.getElementById("vpUndoSaid13901");
      if (!region) {
        try {
          region = document.createElement("span");
          region.id = "vpUndoSaid13901";
          region.setAttribute("role", "status");
          region.setAttribute("aria-live", "polite");
          region.setAttribute("aria-atomic", "true");
          region.style.cssText = "position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0";
          (document.body || document.documentElement).appendChild(region);
        } catch (e1) { return; }
      }
      setTimeout(function () { try { region.textContent = text; } catch (e2) {} }, 80);
    }, after || 1200);
  }
  function vpUndoFocus13901() {
    var raw = null;
    try { raw = sessionStorage.getItem("vp-undo-focus.v1"); } catch (e) { return; }
    if (!raw) return;
    try { sessionStorage.removeItem("vp-undo-focus.v1"); } catch (e0) {}
    var pend = null;
    try { pend = JSON.parse(raw); } catch (e1) { return; }
    if (!pend || typeof pend.id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(pend.id)) return;
    var tries = 0;
    (function place() {
      var rows = document.querySelectorAll(".lib-item");
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].dataset && rows[i].dataset.vid === pend.id) {
          var act = rows[i].querySelector(".lib-open") || rows[i].querySelector(".lib-act");
          if (act) { try { act.focus(); } catch (e2) {} }
          return;
        }
      }
      if (tries++ < 100) setTimeout(place, 50);
    })();
  }
  function vpUndoRow13901(rec) {
    if (!rec || rec.store !== LIB_KEY || typeof rec.pre !== "string") return null;
    var before = null, after = null;
    try { before = JSON.parse(rec.pre); } catch (e) { return null; }
    try { after = JSON.parse(localStorage.getItem(rec.store) || "null"); } catch (e1) { return null; }
    if (!before || typeof before !== "object") return null;
    var names = ["queue", "favs", "later", "hist"];
    for (var i = 0; i < names.length; i++) {
      var a = Array.isArray(before[names[i]]) ? before[names[i]] : [];
      var b = (after && Array.isArray(after[names[i]])) ? after[names[i]] : [];
      for (var j = 0; j < a.length; j++) {
        var id = a[j] && a[j].id;
        if (typeof id !== "string" || !id) continue;
        var seen = false;
        for (var k = 0; k < b.length; k++) { if (b[k] && b[k].id === id) { seen = true; break; } }
        if (!seen) return { id: id, list: names[i] };
      }
    }
    return null;
  }
'''

A_OLD = '  function vpUndoOffer13900() {'
A_NEW = HELPERS + '  function vpUndoOffer13900() {'

B_OLD = 'toastUndo(rec.msg + " \\u00b7 " + T("Still undoable after the reload"), function () {\n      try { sessionStorage.setItem(UNDO_GIVE13900, JSON.stringify(rec)); sessionStorage.removeItem(UNDO_KEEP13900); } catch (e) {}'
B_NEW = ('toastUndo(rec.msg + " \\u00b7 " + T("Still undoable after the reload"), function () {\n'
         '      /* Round w17: the reload this Undo runs leaves the page with nothing said and the keyboard on <body>; the row\n'
         '         that will come back is named here, before the reload, so the next page can put the keyboard on it. */\n'
         '      try { var back13901 = vpUndoRow13901(rec); if (back13901) sessionStorage.setItem("vp-undo-focus.v1", JSON.stringify(back13901)); } catch (eB) {}\n'
         '      try { sessionStorage.setItem(UNDO_GIVE13900, JSON.stringify(rec)); sessionStorage.removeItem(UNDO_KEEP13900); } catch (e) {}')

C_OLD = 'if (said) { sessionStorage.removeItem(UNDO_SAID13900); setTimeout(function () { try { toast(T(said)); } catch (e) {} }, 1200); }'
C_NEW = 'if (said) { sessionStorage.removeItem(UNDO_SAID13900); vpUndoSaid13901(said, 1200); }'

D_OLD = 'setTimeout(function () { try { toast(T("Could not undo the clear - the list changed since.")); } catch (e) {} }, 1200);'
D_NEW = 'vpUndoSaid13901(T("Could not undo the clear - the list changed since."), 1200);'

E_OLD = '  (function () {\n    var run = function () { setTimeout(function () { try { vpUndoOffer13900(); } catch (e) {} }, 2600); };'
E_NEW = '  (function () {\n    /* Round w17: the keyboard goes back to the row the reload put back. */\n    try { vpUndoFocus13901(); } catch (eF) {}\n    var run = function () { setTimeout(function () { try { vpUndoOffer13900(); } catch (e) {} }, 2600); };'

def main():
    files = [f for f in glob.glob('app-1.*.js') if 'vpUndoSaid13901' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w17-undo-apply: expected one app-1 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    for name, old, new in (('helpers', A_OLD, A_NEW), ('handler', B_OLD, B_NEW), ('said', C_OLD, C_NEW), ('left', D_OLD, D_NEW), ('boot', E_OLD, E_NEW)):
        n = text.count(old)
        if n != 1:
            sys.exit('w17-undo-apply: anchor %s occurs %d times in %s' % (name, n, path))
        text = text.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(text)
    print('w17-undo-apply: patched ' + path)

if __name__ == '__main__':
    main()
