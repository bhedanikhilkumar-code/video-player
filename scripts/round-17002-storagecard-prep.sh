#!/bin/sh
# Round <N> (w16): the storage card names English in its own language - every Latin run inside its Hindi or Gujarati text
# carries lang="en". Idempotent; reads VP_NUM for the round number. index.html only.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-storage-card-names-english-in-its-own-language.browser.cjs"
[ -f "scripts/round-$N-storagecard-prep.sh" ] || cp "$0" "scripts/round-$N-storagecard-prep.sh"
BASE="${VP_BASE:-origin/main}"   # always the live tip: a stale VP_TREE_BASE makes every re-apply abort
if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import sys
N = sys.argv[1]
html = open('index.html', encoding='utf-8', newline='').read()
if 'eW16storage298' in html:
    print('prep: the storage card already names English in its own language')
else:
    ANCHOR = '<script id="r14133-dl-why">'
    if ANCHOR not in html:
        raise SystemExit('prep: the r14133 downloader script is not in this index.html')
    SCRIPT = '''<script id="r''' + N + '''-storagecard">
/* Round ''' + N + ''' (w16): the storage card names English in its own language.
   The card under Settings is a Hindi or Gujarati sentence with English inside it - the summary says "5 एंट्री · 4.2 KB",
   the hint ends "ब्राउज़र की 5 MB सीमा में है.", and every row carries a size like "3.8 KB · कुछ जगह नहीं छूटती" and a
   store key like "vp-prefs.v1" - and none of those runs has a lang of its own, so a screen reader reading Hindi keeps the
   Hindi voice for "KB" and for the key (WCAG 3.1.2). The rows are built by the bundle after the first paint and rebuilt
   whenever a store changes, so this is a hook and not markup: it wraps each Latin run inside the card in a span carrying
   lang="en", and it does it again on every repaint. The words are the same words, and an English page is left alone.
   eW16storage298 */
(function () {
  "use strict";
  var HI = /[\\u0900-\\u097F]/, GU = /[\\u0A80-\\u0AFF]/;
  var LATIN = /[A-Za-z][A-Za-z0-9+&'.\\-]*(?:\\s+[A-Za-z0-9][A-Za-z0-9+&'.\\-]*)*/g;
  var ID = "storageCard298";
  function pageLang() { return (document.documentElement.getAttribute("lang") || "en").toLowerCase().slice(0, 2); }
  function wrapRun(root) {
    var lg = pageLang();
    if (lg !== "hi" && lg !== "gu") return 0;
    var all = root.textContent || "";
    if (!HI.test(all) && !GU.test(all)) return 0;
    var made = 0, nodes = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(function (node) {
      var t = node.nodeValue || "";
      if (!t.trim()) return;
      var host = node.parentElement;
      if (!host || host.closest('[lang="en"]') || host.closest("pre,script,style")) return;
      LATIN.lastIndex = 0;
      var m, parts = [], last = 0, changed = false;
      while ((m = LATIN.exec(t))) {
        if (m.index > last) parts.push(document.createTextNode(t.slice(last, m.index)));
        var span = document.createElement("span");
        span.setAttribute("lang", "en");
        span.textContent = m[0];
        parts.push(span);
        last = m.index + m[0].length;
        changed = true;
      }
      if (!changed) return;
      if (last < t.length) parts.push(document.createTextNode(t.slice(last)));
      var frag = document.createDocumentFragment();
      parts.forEach(function (n) { frag.appendChild(n); });
      node.parentNode.replaceChild(frag, node);
      made++;
    });
    return made;
  }
  function sweep() {
    var root = document.getElementById(ID);
    if (!root) return;
    var obs = root.__vpStorageCardLang;
    if (obs) obs.disconnect();
    wrapRun(root);
    if (!obs && window.MutationObserver) {
      obs = new MutationObserver(function () {
        obs.disconnect();
        wrapRun(root);
        obs.observe(root, { childList: true, characterData: true, subtree: true });
      });
      root.__vpStorageCardLang = obs;
    }
    if (obs) obs.observe(root, { childList: true, characterData: true, subtree: true });
  }
  window.addEventListener("vp-lang-done441", function () { setTimeout(sweep, 0); });
  document.addEventListener("vp-lang-done441", function () { setTimeout(sweep, 0); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", sweep); else sweep();
  setTimeout(sweep, 600);
})();
</script>
''' + ANCHOR
    html = html.replace(ANCHOR, SCRIPT, 1)
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
    print('prep: the storage card names English in its own language now')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import sys
num, path = sys.argv[1], sys.argv[2]
src = open('/downloads/w16-listwords/guard-storagecard.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
BASE=$(git rev-parse HEAD)
# package.json is declared, not bumped: land.py writes the version inside the lock. The ledger is a hash declaration only -
# never in --files, never a copy.
python3 scripts/mkpatch.py "/tmp/module-$N-storagecard.py" "$BASE" index.html package.json "$GUARD" "scripts/round-$N-storagecard-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-storagecard.py"
echo "base $BASE"
echo "files index.html package.json $GUARD scripts/round-$N-storagecard-prep.sh"
echo "patch /tmp/module-$N-storagecard.py"
