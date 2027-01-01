#!/bin/sh
# Round <N> (w16): the whole page names English in its own language, not four cards at a time.
# The wrap that gives an English name inside a Hindi or Gujarati sentence its own lang="en" ran over a list of card ids,
# so every host the list did not name - the boot view alone had 44 such runs (YouTube, VTT, m3u, CSV, Shorts, PNG, JSON,
# MP3, WebM, PiP, PDF, OPML, "HD Video Player") - kept the page voice for the names it prints. This is one hook over the
# whole document instead of a host list: same rules (a name the app cannot say in the page's own language, three
# characters or more, never a whole sentence), the same unwrap pass after it, and an English page is left alone.
# Idempotent; reads VP_NUM for the round number. index.html only.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-whole-page-names-english-in-its-own-language.browser.cjs"
[ -f "scripts/round-$N-tgsweep-prep.sh" ] || cp "$0" "scripts/round-$N-tgsweep-prep.sh"
BASE="${VP_BASE:-origin/main}"
if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
# A marker in the BASE commit means this round is already on main: stop (exit 3) and let the lander abort. A marker only in
# the working tree is this landing's own earlier apply (the re-apply path), so the prep carries on.
if git cat-file -e "$BASE:index.html" 2>/dev/null && git show "$BASE:index.html" | grep -q "eW16tgsweep$N"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - "$N" <<'PY'
import sys
N = sys.argv[1]
MARK = 'eW16tgsweep' + N
html = open('index.html', encoding='utf-8', newline='').read()
if MARK in html:
    print('prep: this tree already carries the round (marker %s), carrying on' % MARK)
else:
    BLOCK = r'''<script id="rNNNNN-tgsweep">
/* Round NNNNN (w16): the whole page names English in its own language.
   The earlier wrap hooks named a list of cards each, so every host the lists did not name kept the page voice for the
   English it prints: the boot view alone carried 44 such runs in Hindi and Gujarati - "YouTube" seventeen times, "m3u",
   "CSV", "VTT", "Shorts", "PNG", "JSON", "MP3", "WebM", "PiP", "PDF", "OPML", "A-B", "bookmarks.html", "HD Player",
   "HD Video Player" - and a reader reading Hindi reads those names in Hindi phonetics (WCAG 3.1.2). This is the same
   rule over the whole document instead of a host list: a Latin run the app cannot say in the page's own language, three
   characters or more, never a whole sentence, wrapped in a span carrying lang="en"; a second pass unwraps any span whose
   text the app can translate now, because the bundle brings window.T after the first sweep. Text inside script, style,
   pre, code, textarea, select, option, title and an editable node is left alone, and an English page is left alone.
   MMMMM */
(function () {
  "use strict";
  var HI = /[\u0900-\u097F]/, GU = /[\u0A80-\u0AFF]/;
  var LATIN = /[A-Za-z][A-Za-z0-9+&'.\-]*(?:\s+[A-Za-z0-9][A-Za-z0-9+&'.\-]*)*/g;
  var SKIP = 'pre,script,style,textarea,code,select,option,title,[contenteditable=""],[contenteditable="true"],[contenteditable="plaintext-only"]';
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
      if (!host) return;
      if (host.closest('[lang="en"]')) return;
      if (host.closest(SKIP)) return;
      /* Round 17119 (w16): a name, not a word the app can say in the page's own language, and not a whole sentence. */
      var runT = t.trim();
      if (runT.length >= 3 && typeof window.T === "function") { try { var trT = window.T(runT); if (trT && trT !== runT) return; } catch (eT) {} }
      if (!HI.test(t) && !GU.test(t) && runT.split(/\s+/).length > 4) return;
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
  function unwrapTranslatable(root) {
    if (typeof window.T !== "function") return 0;
    var made = 0, spans = root.querySelectorAll('span[lang="en"]');
    for (var i = 0; i < spans.length; i++) {
      var s = spans[i], t = (s.textContent || "").trim();
      if (!t || t.length < 3) continue;
      var tr = null;
      try { tr = window.T(t); } catch (e) { continue; }
      if (tr && tr !== t) { var tn = document.createTextNode(s.textContent); s.parentNode.replaceChild(tn, s); made++; }
    }
    return made;
  }
  var pending = 0;
  function sweep() {
    pending = 0;
    var root = document.body;
    if (!root) return;
    var obs = root.__vpWrapAllLang;
    if (obs) obs.disconnect();
    wrapRun(root);
    unwrapTranslatable(root);
    if (obs) obs.observe(root, { childList: true, characterData: true, subtree: true });
  }
  function soon() { if (pending) return; pending = setTimeout(sweep, 200); }
  function watch() {
    var root = document.body;
    if (!root) return;
    if (window.MutationObserver) {
      if (!root.__vpWrapAllLang) root.__vpWrapAllLang = new MutationObserver(soon);
      root.__vpWrapAllLang.disconnect();
      root.__vpWrapAllLang.observe(root, { childList: true, characterData: true, subtree: true });
    }
    sweep();
  }
  window.addEventListener("vp-lang-done441", function () { setTimeout(watch, 0); });
  document.addEventListener("vp-lang-done441", function () { setTimeout(watch, 0); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch); else watch();
  setTimeout(watch, 600);
  setTimeout(watch, 1800);
  setTimeout(watch, 3000);
})();
</script>
'''
    block = BLOCK.replace('NNNNN', N).replace('MMMMM', MARK)
    anchor = '</body>'
    if html.count(anchor) != 1:
        raise SystemExit('prep: index.html does not carry exactly one </body>')
    html = html.replace(anchor, block + anchor)
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
    print('prep: the whole-document wrap hook is in index.html')
PY
if [ ! -f "$GUARD" ]; then
  cp /downloads/w16-listwords/guard-tgsweep.cjs "$GUARD"
  sed -i "s/ROUNDNUM/$N/g" "$GUARD"
  echo "prep: wrote $GUARD"
fi
BASE=$(git rev-parse HEAD)
# The lander takes the patch module from the path this plan prints, and it re-runs this prep on the tip the lock holds,
# so the module is written here, against the tree this prep just made - a module built against an older base is refused
# as one that would write the whole file back and take out whatever landed in between.
if [ -n "${VP_NUM:-}" ] && [ -f scripts/mkpatch.py ]; then
  PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py --declarations-only package.json "/tmp/patch-module-$N.py" "$BASE" index.html package.json "$GUARD" "scripts/round-$N-tgsweep-prep.sh" >/dev/null 2>&1 || true
  printf '\nBASEFILE_41 = "package.json %s"\n' "$(git show "$BASE:package.json" | sha256sum | cut -d" " -f1)" >> "/tmp/patch-module-$N.py" 2>/dev/null || true
fi
echo "base $BASE"
echo "files index.html package.json $GUARD scripts/round-$N-tgsweep-prep.sh"
echo "patch /tmp/patch-module-$N.py"
echo "delete"
