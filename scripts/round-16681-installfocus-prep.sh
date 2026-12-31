#!/bin/sh
# Round <N> (w16): the install help card takes the focus it opened for.
# Idempotent; reads VP_NUM for the round number. index.html only.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-install-help-card-takes-the-focus-it-opened-for.browser.cjs"
[ -f "scripts/round-$N-installfocus-prep.sh" ] || cp "$0" "scripts/round-$N-installfocus-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import sys
N = sys.argv[1]
html = open('index.html', encoding='utf-8', newline='').read()
if 'eW16installfocus' in html:
    print('prep: the install card already takes the focus it opened for')
else:
    OLD = '<div class="install-help" id="installHelp" role="status" hidden>'
    NEW = '<div class="install-help" id="installHelp" role="region" aria-labelledby="installHelpTitle" tabindex="-1" hidden>'
    if OLD not in html:
        raise SystemExit('prep: the install help card is not in this index.html in the shape this prep expects')
    html = html.replace(OLD, NEW, 1)
    ANCHOR = '<script id="r14133-dl-why">'
    if ANCHOR not in html:
        raise SystemExit('prep: the r14133 downloader script is not in this index.html')
    SCRIPT = '''<script id="r''' + N + '''-installfocus">
/* Round ''' + N + ''' (w16): the install help card opens where the person is, so it takes the focus.
   Pressing "Install app" where the browser offers no prompt opens a help card. Measured on the base: focus stayed on the
   chip, and the card's only control, "Got it", sat 28 Tab presses away (index 29 of the page's 823 focusables), so a
   keyboard or screen-reader user was told nothing and had to walk the header to dismiss a panel that had opened for them.
   The card was a role="status" region holding a button, which is not what a status region is for - Chrome's accessibility
   tree exposed its words as loose text and nothing took the reading. It is a named region now, and when a press opens it
   the card itself takes the focus: its heading and instructions are read from where the person is and one Tab reaches
   "Got it". Closing still returns the focus to the chip. eW16installfocus */
(function () {
  "use strict";
  var card = document.getElementById("installHelp");
  var btn = document.getElementById("installBtn");
  if (!card || !btn) return;
  var armed = 0;
  btn.addEventListener("click", function () { armed = Date.now(); }, true);
  function take() {
    if (card.hidden || !armed || Date.now() - armed > 2000) return;
    armed = 0;
    if (!card.hasAttribute("tabindex")) card.setAttribute("tabindex", "-1");
    try { card.focus({ preventScroll: true }); } catch (e) { card.focus(); }
  }
  if (window.MutationObserver) new MutationObserver(take).observe(card, { attributes: true, attributeFilter: ["hidden"] });
  // The card is shown on the press's own task; a card that is already open when this script arrives takes the focus here.
  take();
})();
</script>
''' + ANCHOR
    html = html.replace(ANCHOR, SCRIPT, 1)
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
    print('prep: the install card takes the focus it opened for')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import sys
num, path = sys.argv[1], sys.argv[2]
src = open('/downloads/w16-listwords/guard-installfocus.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-installfocus.py" "$BASE" index.html "$GUARD" "scripts/round-$N-installfocus-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-installfocus.py"
echo "base $BASE"
echo "files index.html $GUARD scripts/round-$N-installfocus-prep.sh"
echo "patch /tmp/module-$N-installfocus.py"
