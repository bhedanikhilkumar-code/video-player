#!/bin/sh
# Round <N> (w16): a getting-started step wraps instead of being cut at 200% text.
# Idempotent; reads VP_NUM for the round number. index.html only.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-a-getting-started-step-wraps-instead-of-being-cut.browser.cjs"
[ -f "scripts/round-$N-gswrap-prep.sh" ] || cp "$0" "scripts/round-$N-gswrap-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
python3 - <<'PY'
html = open('index.html', encoding='utf-8', newline='').read()
if 'eW16gswrap' in html:
    print('prep: the step label already wraps')
else:
    ANCHOR = '''<script id="round-step-title-w17">'''
    NEW = '''<style id="round-w16-gslist-wrap">
/* Round W16: a getting-started step label is one line with an ellipsis, and at 200% text it was cut - "Add a video to
   the…" - so the one place that tells a new person what to do first lost the end of every step. The label wraps now and
   the row grows with it; the tick keeps its own size. eW16gswrap */
#gsList li > span { white-space: normal !important; overflow: visible !important; text-overflow: clip !important; }
</style>
''' + ANCHOR
    if ANCHOR not in html:
        raise SystemExit('prep: the w17 step-title script is not in this index.html')
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html.replace(ANCHOR, NEW, 1))
    print('prep: the step label wraps now')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import sys
num, path = sys.argv[1], sys.argv[2]
src = open('/downloads/w16-listwords/guard-gswrap.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-gswrap.py" "$BASE" index.html "$GUARD" "scripts/round-$N-gswrap-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-gswrap.py"
echo "base $BASE"
echo "files index.html $GUARD scripts/round-$N-gswrap-prep.sh"
echo "patch /tmp/module-$N-gswrap.py"
