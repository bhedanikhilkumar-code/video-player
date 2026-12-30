#!/bin/sh
# Round <N> (w16): the two workbench sections say their own names.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-two-workbench-sections-say-their-names.browser.cjs"
[ -f "scripts/round-$N-sectionnames-prep.sh" ] || cp "$0" "scripts/round-$N-sectionnames-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
OLDF=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
DONE=$(python3 - "$OLDF" <<'PY'
import sys
print('yes' if 'eW16sect' in open(sys.argv[1], encoding='utf-8', newline='').read() else 'no')
PY
)
if [ "$DONE" = "no" ]; then
python3 - "$OLDF" <<'PY'
import sys
path = sys.argv[1]
src = open(path, encoding='utf-8', newline='').read()
PAIR = '''    var section=document.createElement("section");section.id="pairStage446";section.className="lp-workbench";'''
PAIRNEW = PAIR + '''
    /* Round W16: nine of this page's eleven sections are named for a reader moving by region, and the two workbenches
       were not - they carried a visible heading and no name, so the one pair of tools about two files at once was
       announced as an unnamed region. Each section is named by its own heading now, the way its nine neighbours are. */
    section.setAttribute("aria-labelledby","pairStage446H"); /* eW16sect */'''
if PAIR not in src:
    raise SystemExit('prep: the paired stage section is not in this bundle')
src = src.replace(PAIR, PAIRNEW, 1)
WIPE = '''    var box=document.createElement("section");box.id="liveWipe448";box.className="lp-workbench";'''
WIPENEW = WIPE + '''
    box.setAttribute("aria-labelledby","liveWipe448H"); /* eW16sect */'''
if WIPE not in src:
    raise SystemExit('prep: the live wipe section is not in this bundle')
src = src.replace(WIPE, WIPENEW, 1)
# the headings need the ids the sections now point at
HPAIR = '''<h4 data-pair="Paired viewing stage">'''
HPAIRNEW = '''<h4 id="pairStage446H" data-pair="Paired viewing stage">'''
HWIPE = '''<h4 data-wipe="Live wipe comparison">'''
HWIPENEW = '''<h4 id="liveWipe448H" data-wipe="Live wipe comparison">'''
if HPAIR not in src or HWIPE not in src:
    raise SystemExit('prep: a workbench heading is not in this bundle')
src = src.replace(HPAIR, HPAIRNEW, 1).replace(HWIPE, HWIPENEW, 1)
open(path, 'w', encoding='utf-8', newline='').write(src)
print('prep: patched ' + path)
PY
python3 - "$OLDF" <<'PYS'
import os, re, sys
named = sys.argv[1]
for f in sorted(os.listdir('.')):
    if re.match(r'app-1\.[0-9a-f]{10}\.js$', f) and f != named:
        os.remove(f)
        print('prep: removed stray ' + f)
PYS
node scripts/vp-relink.cjs "$OLDF" > "/tmp/relink-$N.log" 2>&1 || { cat "/tmp/relink-$N.log"; exit 1; }
tail -2 "/tmp/relink-$N.log"
fi
NEWB=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
python3 - "$NEWB" <<'PY'
import os, re, sys
named = sys.argv[1]
for f in sorted(os.listdir('.')):
    if re.match(r'app-1\.[0-9a-f]{10}\.js$', f) and f != named:
        os.remove(f)
        print('prep: removed stray ' + f)
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import sys
num, path = sys.argv[1], sys.argv[2]
src = open('/downloads/w16-listwords/guard-sectionnames.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
echo "prep: the two workbench sections are named in $NEWB"
BASE=$(git rev-parse HEAD)
OLDB=$(python3 -c "import re,subprocess;n=re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0);print(' '.join([f for f in subprocess.run(['git','ls-files','app-1.*.js'],capture_output=True,text=True).stdout.split() if f!=n]))")
python3 scripts/mkpatch.py "/tmp/module-$N-sectionnames.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "scripts/round-$N-sectionnames-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-sectionnames.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD scripts/round-$N-sectionnames-prep.sh"
for d in $OLDB; do echo "delete $d"; done
echo "patch /tmp/module-$N-sectionnames.py"
