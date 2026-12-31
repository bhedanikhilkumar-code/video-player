#!/bin/sh
# Round <N> (w16): Escape leaves pick mode and says so.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-escape-leaves-pick-mode-and-says-so.browser.cjs"
[ -f "scripts/round-$N-escape-prep.sh" ] || cp "$0" "scripts/round-$N-escape-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
OLDF=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
DONE=$(python3 - "$OLDF" <<'PY'
import sys
src = open(sys.argv[1], encoding='utf-8', newline='').read()
print('yes' if 'eW16esc' in src else 'no')
PY
)
if [ "$DONE" = "no" ]; then
python3 - "$OLDF" <<'PY'
import sys
path = sys.argv[1]
src = open(path, encoding='utf-8', newline='').read()
ANCHOR = '''    try { if (window.toast) window.toast(T("Pick many") + ": " + T(prefs.qPick ? "on" : "off")); } catch (eW16pick) {}
  });
  if ($("qPickAllBtn"))'''
NEW = '''    try { if (window.toast) window.toast(T("Pick many") + ": " + T(prefs.qPick ? "on" : "off")); } catch (eW16pick) {}
  });
  /* Round W16: Escape is the other way out of pick mode, and it said nothing - the chip writes its own line, so a
     keyboard user who pressed Escape to leave the bar stayed in pick mode and heard nothing about it. Escape now leaves
     pick mode and says the same line the chip says. */
  window.addEventListener("keydown", function (eW16esc) {
    if (eW16esc.key !== "Escape" && eW16esc.key !== "Esc") return;
    if (!qPickOn()) return;
    prefs.qPick = false; qPicked = [];
    savePrefs(); renderLib(); vpPop(qPickBtn);
    try { if (window.toast) window.toast(T("Pick many") + ": " + T(prefs.qPick ? "on" : "off")); } catch (eW16pick) {}
  }, true);
  if ($("qPickAllBtn"))'''
if ANCHOR not in src:
    raise SystemExit('prep: the pick chip anchor is not in this bundle')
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
src = open('/downloads/w16-listwords/guard-escape.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
echo "prep: the pick chip's Escape line is in $NEWB"
BASE=$(git rev-parse HEAD)
OLDB=$(python3 -c "import re,subprocess;n=re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0);print(' '.join([f for f in subprocess.run(['git','ls-files','app-1.*.js'],capture_output=True,text=True).stdout.split() if f!=n]))")
python3 scripts/mkpatch.py "/tmp/module-$N-escape.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "scripts/round-$N-escape-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-escape.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD scripts/round-$N-escape-prep.sh"
for d in $OLDB; do echo "delete $d"; done
echo "patch /tmp/module-$N-escape.py"
