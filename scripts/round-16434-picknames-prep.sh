#!/bin/sh
# Round <N> (w16): the pick bar's two bare buttons say what they act on.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-pick-bars-two-bare-buttons-say-what-they-act-on.browser.cjs"
[ -f "scripts/round-$N-picknames-prep.sh" ] || cp "$0" "scripts/round-$N-picknames-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
OLDF=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
DONE=$(python3 - "$OLDF" <<'PY'
import sys
print('yes' if 'eW16names' in open(sys.argv[1], encoding='utf-8', newline='').read() else 'no')
PY
)
if [ "$DONE" = "no" ]; then
python3 - "$OLDF" <<'PY'
import sys
path = sys.argv[1]
src = open(path, encoding='utf-8', newline='').read()
ANCHOR = '''["qPickDoneBtn", "Done"]].forEach(function (pr) { var b = $(pr[0]); if (b) b.textContent = T(pr[1]); });'''
NEW = ANCHOR + '''
    /* Round W16: every button in this bar is named for what it acts on - "Pick watched", "Invert picks", "Keep only
       picked" - except the two that clear and fill the picks. They were named "All" and "None", so a screen reader read
       "All, button" and "None, button" with no object at all. They say the object now, in the app's own words. */
    try {
      var _bAll16 = $("qPickAllBtn"); if (_bAll16) _bAll16.setAttribute("aria-label", T("All") + " " + T("videos"));
      var _bNone16 = $("qPickNoneBtn"); if (_bNone16) _bNone16.setAttribute("aria-label", T("None") + " " + T("picked"));
    } catch (eW16names) {}'''
if ANCHOR not in src:
    raise SystemExit('prep: the pick bar label table is not in this bundle')
open(path, 'w', encoding='utf-8', newline='').write(src.replace(ANCHOR, NEW, 1))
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
src = open('/downloads/w16-listwords/guard-picknames.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
if false; then
cat >> docs/lane-notes/w16.md <<'NOTE'

## Five things a landing on this box needs

Tonight's landings lost more time to the box than to the code, so here they are in one place.

1. A bundle's new name comes from `node scripts/vp-relink.cjs <bundle>`. A name computed by hand fails check-bundles: the
   gate reads the name against the content and refuses the tree.
2. Sweep the stray app-1 bundles *before* relinking. A reapply lands on a tree that already carries the previous rename,
   and vp-relink refuses to work in a tree with a bundle index.html does not name.
3. Reset to the prep's base only when this clone actually has that object: `git rev-parse --verify "$BASE^{commit}"` first.
   The lander's tree can sit on a commit that came from the API and was never fetched here, and `git reset --hard` on it
   exits 128, which the lander reports as the reapply failing.
4. A guard waits for the announcement, not for a fixed sleep. A live-region line can land a beat after the repaint, and
   1200 ms is not enough on a loaded box: wait on `window.__heard` holding the line, then assert.
5. A PR that reads `mergeable_state=dirty` is not the merge. The lander opens a second PR off the fresh base and that one
   merges; the first stays open and is not evidence of anything.
NOTE
echo "prep: wrote the lane note"
fi
echo "prep: the pick bar's two bare buttons are named in $NEWB"
BASE=$(git rev-parse HEAD)
OLDB=$(python3 -c "import re,subprocess;n=re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0);print(' '.join([f for f in subprocess.run(['git','ls-files','app-1.*.js'],capture_output=True,text=True).stdout.split() if f!=n]))")
python3 scripts/mkpatch.py "/tmp/module-$N-picknames.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "scripts/round-$N-picknames-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-picknames.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD scripts/round-$N-picknames-prep.sh"
for d in $OLDB; do echo "delete $d"; done
echo "patch /tmp/module-$N-picknames.py"
