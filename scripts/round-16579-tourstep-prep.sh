#!/bin/sh
# Round <N> (w16): the welcome tour says which step it is on.
# Idempotent; reads VP_NUM for the round number. index.html only.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-welcome-tour-says-which-step-it-is-on.browser.cjs"
[ -f "scripts/round-$N-tourstep-prep.sh" ] || cp "$0" "scripts/round-$N-tourstep-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
python3 - <<'PY'
html = open('index.html', encoding='utf-8', newline='').read()
if 'eW16step' in html:
    print('prep: the tour already says which step it is on')
else:
    OLD = '''<div class="tour-dots" id="tourDots"></div>'''
    NEW = '''<div class="tour-dots" id="tourDots" aria-hidden="true"></div><p class="sr-only" id="tourStep"></p>'''
    if OLD not in html:
        raise SystemExit('prep: the tour dots are not in this index.html')
    html = html.replace(OLD, NEW, 1)
    OLD2 = '''    ov.querySelector("#tourSkip").textContent = T("Skip");'''
    NEW2 = '''    /* Round W16: the tour is three steps and nothing said which one a reader was on - the dots that show it are
       decoration with no text. The step counter is a line a screen reader reads and the screen does not show. eW16step */
    try { ov.querySelector("#tourStep").textContent = (i + 1) + " / " + steps.length; } catch (eW16step) {}
    ov.querySelector("#tourSkip").textContent = T("Skip");'''
    if OLD2 not in html:
        raise SystemExit('prep: the tour render is not in this index.html')
    html = html.replace(OLD2, NEW2, 1)
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
    print('prep: the tour says which step it is on')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import sys
num, path = sys.argv[1], sys.argv[2]
src = open('/downloads/w16-listwords/guard-tourstep.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-tourstep.py" "$BASE" index.html "$GUARD" "scripts/round-$N-tourstep-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-tourstep.py"
echo "base $BASE"
echo "files index.html $GUARD scripts/round-$N-tourstep-prep.sh"
echo "patch /tmp/module-$N-tourstep.py"
