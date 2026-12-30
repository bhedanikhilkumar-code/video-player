#!/bin/sh
# Round <N> (w16): the welcome tour's step is the dialog's description, not only its title.
# Idempotent; reads VP_NUM for the round number. index.html only - no bundle, no manifest.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-welcome-tour-says-its-step.browser.cjs"
[ -f "scripts/round-$N-tourdesc-prep.sh" ] || cp "$0" "scripts/round-$N-tourdesc-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
python3 - "$N" <<'PY'
import sys
num = sys.argv[1]
html = open('index.html', encoding='utf-8', newline='').read()
if 'eW16desc' in html:
    print('prep: the tour already describes its step')
else:
    ANCHOR = '''  ov.setAttribute("aria-labelledby", "tourTitle");'''
    NEW = '''  ov.setAttribute("aria-labelledby", "tourTitle");
  /* Round W16: the dialog was named by its title alone, so the step itself - "Paste a video link above and tap Load
     video..." - was not part of what a reader said when focus entered the tour; a person heard "Welcome to Video
     Player!" and then the Next button. The step is the dialog's description now. */
  ov.setAttribute("aria-describedby", "tourBody"); /* eW16desc */'''
    if ANCHOR not in html:
        raise SystemExit('prep: the tour overlay is not in this index.html')
    html = html.replace(ANCHOR, NEW, 1)
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
    print('prep: the tour describes its step now')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import sys
num, path = sys.argv[1], sys.argv[2]
src = open('/downloads/w16-listwords/guard-tourdesc.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-tourdesc.py" "$BASE" index.html "$GUARD" "scripts/round-$N-tourdesc-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-tourdesc.py"
echo "base $BASE"
echo "files index.html $GUARD scripts/round-$N-tourdesc-prep.sh"
echo "patch /tmp/module-$N-tourdesc.py"
