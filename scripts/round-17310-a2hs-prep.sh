#!/bin/sh
# Round <N> (w16): the add-to-home sheet waits for a welcome tour that is on screen. tourIsUp() asked whether the tour
# overlay takes the pointer, and the app's own rule is pointer-events:none on the overlay with the card inside it taking the
# pointer, so the answer was "no" while the tour was up and the sheet revealed behind it.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round9221-the-add-to-home-sheet-waits-for-the-tour-and-then-shows.browser.cjs"
BASE="${VP_BASE:-origin/main}"
if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
if git cat-file -e "$BASE:index.html" 2>/dev/null && git show "$BASE:index.html" | grep -q "eW16tourvis"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - "$N" <<'PY'
import sys
N = sys.argv[1]
html = open('index.html', encoding='utf-8').read()
OLD = 'function tourIsUp(){ var t = document.getElementById("tourOverlay"); if (!t || !t.getClientRects().length) return false; if (t.classList.contains("tour-out")) return false; return getComputedStyle(t).pointerEvents !== "none"; }'
NEW = ('/* Round ' + N + ' (w16): the overlay is a popover whose own rule is pointer-events:none with the card inside it taking the\n'
       '   pointer (#tourOverlay[popover] and its children), so asking whether the overlay takes the pointer answered "no" while\n'
       '   the tour was on screen - measured at 390x780 on a first visit: tour present, rects yes, class empty, opacity 1,\n'
       '   pointer-events none, and #a2hs.show already up behind it. The question is whether the tour is VISIBLE. eW16tourvis */\n'
       '  function tourIsUp(){ var t = document.getElementById("tourOverlay"); if (!t || !t.getClientRects().length) return false; if (t.classList.contains("tour-out")) return false; var st = getComputedStyle(t); if (st.display === "none" || st.visibility === "hidden") return false; return parseFloat(st.opacity || "1") > 0.05; }')
if 'eW16tourvis' in html:
    print('prep: the tour is already read by its visibility')
elif OLD not in html:
    raise SystemExit('prep: index.html does not carry the tourIsUp body this round rewrites')
else:
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html.replace(OLD, NEW, 1))
    print('prep: the sheet waits for a tour that is on screen')

g = open('tests/round9221-the-add-to-home-sheet-waits-for-the-tour-and-then-shows.browser.cjs', encoding='utf-8').read()
if 'langPick360: true' not in g:
    old_seed = "      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));"
    new_seed = ("      // Round " + N + " (w16): the picker stays away only when the profile says the language was picked - seeded as\n"
                "      // {lang:'en'} alone the picker came up and the tour never rendered, so the premise this guard rests on was false.\n"
                "      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true }));")
    if old_seed not in g:
        raise SystemExit('prep: the guard does not carry the profile seed this round rewrites')
    g = g.replace(old_seed, new_seed, 1)
    print('prep: the guard seeds a profile whose language was picked')
old_up = "  const tourUp = !!tour && !!tour.getClientRects().length && !tour.classList.contains('tour-out') && getComputedStyle(tour).pointerEvents !== 'none';"
new_up = ("  // Round " + N + " (w16): the overlay is a popover styled pointer-events:none with the card inside it taking the pointer,\n"
          "  // so \"takes the pointer\" was never the question - whether it is visible is.\n"
          "  const tst = tour ? getComputedStyle(tour) : null;\n"
          "  const tourUp = !!tour && !!tour.getClientRects().length && !tour.classList.contains('tour-out') && !!tst && tst.display !== 'none' && tst.visibility !== 'hidden' && parseFloat(tst.opacity || '1') > 0.05;")
if old_up in g:
    g = g.replace(old_up, new_up, 1)
    print('prep: the guard reads the tour by its visibility')
open('tests/round9221-the-add-to-home-sheet-waits-for-the-tour-and-then-shows.browser.cjs', 'w', encoding='utf-8', newline='\n').write(g)
PY
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-a2hs.py" "$BASE" index.html package.json "$GUARD" "scripts/round-$N-a2hs-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_41 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-a2hs.py"
echo "base $BASE"
echo "files index.html package.json $GUARD scripts/round-$N-a2hs-prep.sh"
echo "patch /tmp/module-$N-a2hs.py"
