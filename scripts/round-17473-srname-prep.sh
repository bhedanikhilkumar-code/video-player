#!/bin/sh
# Round <N> (w16): the label-in-name pass reads words a person cannot see.
# index.html builds a button's accessible name from its visible words when the name does not already carry them
# (fix()/walk(), ~line 13920-13974). walk() skips aria-hidden subtrees but not the app's own .sr-only ones, and .sr-only is
# position:absolute;width:1px;height:1px;clip-path:inset(50%) - words for a reader, never on the screen. Measured on the tip
# with three rows in the queue: #qProg's name read "0 / 3 0 / 3 - कतार में चल रहा वीडियो ढूँढ़ें (0 / 3)" - the count three
# times, because #qProgTxt ("0 / 3") and the sr-only #qProgSr ("0 / 3") both went into the "visible words" and then the
# app's own name was appended after them. This skips the words the screen never shows. Idempotent; reads VP_NUM.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-name-is-not-built-from-words-nobody-sees.browser.cjs"
[ -f "scripts/round-$N-srname-prep.sh" ] || cp "$0" "scripts/round-$N-srname-prep.sh"
BASE="${VP_BASE:-origin/main}"
# The fixtures are chmod a-w, and a reset that cannot unlink one exits 128 and leaves the tree on the OLD tip - the guards
# then run against stale code while everything looks green. Make them writable and treat a failed reset as fatal.
chmod -R u+w tests/fixtures 2>/dev/null || true
if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then
  git reset --hard --quiet "$BASE" || { echo "prep: the tree could not be reset to $BASE - stopping rather than gating a stale tree"; exit 4; }
fi
if git cat-file -e "$BASE:index.html" 2>/dev/null && git show "$BASE:index.html" | grep -q "eW16srname$N"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - "$N" <<'PY'
import sys
N = sys.argv[1]
MARK = 'eW16srname' + N
html = open('index.html', encoding='utf-8', newline='').read()
old = '''    function walk(n) {
      var s = "";
      for (var i = 0; i < n.childNodes.length; i++) {
        var c = n.childNodes[i];
        if (c.nodeType === 3) s += " " + c.textContent;
        else if (c.nodeType === 1 && c.getAttribute("aria-hidden") !== "true") s += " " + walk(c);
      }
      return s;
    }'''
new = '''    /* Round NNNNN (w16): a word nobody can see is not one of the visible words. This pass exists so a button's name
       carries the words on its face; it skipped aria-hidden subtrees but not the app's own .sr-only ones, and .sr-only is
       position:absolute, 1px by 1px, clip-path inset(50%) - written for a reader, never on the screen. Measured on the
       tip with three rows in the queue: #qProg held "0 / 3" in its text span and "0 / 3" in its sr-only status span, so
       the pass took "0 / 3 0 / 3" for the visible words and put them in front of the app's own name - a reader heard the
       count three times: "0 / 3 0 / 3 - कतार में चल रहा वीडियो ढूँढ़ें (0 / 3)". The screen never showed the count twice.
       MMMMM */
    function unseen(c) {
      if (c.getAttribute("aria-hidden") === "true") return true;
      if (c.hidden) return true;
      var cls = " " + String(c.getAttribute("class") || "") + " ";
      if (/\\s(sr-only|visually-hidden|screen-reader-only|sr)\\s/.test(cls)) return true;
      try {
        var cs = window.getComputedStyle ? window.getComputedStyle(c) : null;
        if (!cs) return false;
        if (cs.display === "none" || cs.visibility === "hidden") return true;
        if (cs.clipPath && cs.clipPath.indexOf("inset(50%") >= 0) return true;
        if (cs.position === "absolute" && parseFloat(cs.width) <= 1 && parseFloat(cs.height) <= 1) return true;
      } catch (e) {}
      return false;
    }
    function walk(n) {
      var s = "";
      for (var i = 0; i < n.childNodes.length; i++) {
        var c = n.childNodes[i];
        if (c.nodeType === 3) s += " " + c.textContent;
        else if (c.nodeType === 1 && !unseen(c)) s += " " + walk(c);
      }
      return s;
    }'''
if MARK in html:
    print('prep: this tree already carries the round (marker %s), carrying on' % MARK)
elif old not in html:
    raise SystemExit('prep: the label-in-name pass does not have the walk() this round was measured against')
else:
    block = new.replace('NNNNN', N).replace('MMMMM', MARK)
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html.replace(old, block))
    print('prep: the pass skips the words the screen never shows')
PY
if [ ! -f "$GUARD" ]; then
  cp /downloads/w16-listwords/guard-srname.cjs "$GUARD"
  sed -i "s/ROUNDNUM/$N/g" "$GUARD"
  echo "prep: wrote $GUARD"
fi
BASE=$(git rev-parse HEAD)
if [ -n "${VP_NUM:-}" ] && [ -f scripts/mkpatch.py ]; then
  PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py --declarations-only package.json "/tmp/patch-module-$N.py" "$BASE" index.html package.json "$GUARD" "scripts/round-$N-srname-prep.sh" >/dev/null 2>&1 || true
  printf '\nBASEFILE_41 = "package.json %s"\n' "$(git show "$BASE:package.json" | sha256sum | cut -d" " -f1)" >> "/tmp/patch-module-$N.py" 2>/dev/null || true
fi
echo "base $BASE"
echo "files index.html package.json $GUARD scripts/round-$N-srname-prep.sh"
echo "patch /tmp/patch-module-$N.py"
echo "delete"
