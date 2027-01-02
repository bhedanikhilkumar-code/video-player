#!/bin/sh
# Round <N> (w16): an English name inside a Hindi or Gujarati sentence carries lang="en".
# Idempotent; reads VP_NUM for the round number. index.html only.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-english-names-in-the-format-and-help-cards-carry-their-language.browser.cjs"
[ -f "scripts/round-$N-langparts4-prep.sh" ] || cp "$0" "scripts/round-$N-langparts4-prep.sh"
BASE="${VP_BASE:-origin/main}"   # always the live tip: a stale VP_TREE_BASE makes every re-apply abort
if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import sys
N = sys.argv[1]
html = open('index.html', encoding='utf-8', newline='').read()
if 'eW16langparts4' in html:
    print('prep: the English names already carry their language')
else:
    ANCHOR = '<script id="r14133-dl-why">'
    if ANCHOR not in html:
        raise SystemExit('prep: the r14133 downloader script is not in this index.html')
    SCRIPT = '''<script id="r''' + N + '''-langparts">
/* Round ''' + N + ''' (w16): an English name inside a Hindi or Gujarati sentence carries its own language.
   The install card's Hindi line says "इस iPhone पर: Safari में Share बटन दबाएं, फिर \\"Add to Home Screen\\" चुनें" and the
   downloader's status line does the same - a Hindi or Gujarati sentence with an English product name inside it, written
   with no lang of its own. A screen reader reading Hindi keeps the Hindi voice for those words, so "Add to Home Screen"
   and "Alt+Z" are mangled, and the one instruction the card exists to give is the part that comes out wrong (WCAG 3.1.2).
   Measured on the base: the card's Hindi text carries three Latin runs and none of them has a lang, and its Gujarati text
   the same. Each run inside a sentence written in the page's own script is wrapped in a span carrying lang="en" now, so a
   reader switches voice for it and back. Nothing else about the line changes: the words are the same words, the wrap is
   redone whenever the card is repainted in another language, and an English page is left alone. eW16langparts4 */
(function () {
  "use strict";
  var HI = /[\\u0900-\\u097F]/, GU = /[\\u0A80-\\u0AFF]/;
  var LATIN = /[A-Za-z][A-Za-z0-9+&'.\\-]*(?:\\s+[A-Za-z0-9][A-Za-z0-9+&'.\\-]*)*/g;
  function pageLang() { return (document.documentElement.getAttribute("lang") || "en").toLowerCase().slice(0, 2); }
  var HOSTS = ['dlNameHint','titleTidyCard','dlAboutHint','transcriptCard261','parallel262','mediaImport347','mediaExportHint349','bmCard'];
  function hosts() { return HOSTS.map(function (id) { return document.getElementById(id); }).filter(Boolean); }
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
      if (!host || host.closest('[lang="en"]') || host.closest("code,pre,script,style")) return;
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
    hosts().forEach(function (root) {
      if (!root) return;
      var obs = root.__vpLangParts;
      if (obs) obs.disconnect();
      wrapRun(root);
      if (!obs && window.MutationObserver) {
        obs = new MutationObserver(function () {
          obs.disconnect();
          wrapRun(root);
          obs.observe(root, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
        });
        root.__vpLangParts = obs;
      }
      if (obs) obs.observe(root, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
    });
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
    print('prep: the English names carry their language now')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import sys
num, path = sys.argv[1], sys.argv[2]
src = open('/downloads/w16-listwords/guard-langparts4.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
BASE=$(git rev-parse HEAD)
# package.json is declared, not bumped: land.py writes the version inside the lock, and a prep that bumps it makes the
# allocated number and the tree disagree.
python3 scripts/mkpatch.py "/tmp/module-$N-langparts.py" "$BASE" index.html package.json "$GUARD" "scripts/round-$N-langparts4-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-langparts.py"
echo "base $BASE"
echo "files index.html package.json $GUARD scripts/round-$N-langparts4-prep.sh"
echo "patch /tmp/module-$N-langparts.py"
