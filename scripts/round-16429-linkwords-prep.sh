#!/bin/sh
# Round <N> (w16): the link box says one sentence, and it fits both buttons.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-link-error-fits-both-buttons.browser.cjs"
[ -f "scripts/round-$N-linkwords-prep.sh" ] || cp "$0" "scripts/round-$N-linkwords-prep.sh"
BASE="${VP_TREE_BASE:-${VP_BASE:-}}"; if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then git reset --hard --quiet "$BASE"; fi
OLDF=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
DONE=$(python3 - "$OLDF" <<'PY'
import sys
print('yes' if 'eW16link' in open(sys.argv[1], encoding='utf-8', newline='').read() else 'no')
PY
)
if [ "$DONE" = "no" ]; then
python3 - "$OLDF" <<'PY'
import sys
path = sys.argv[1]
src = open(path, encoding='utf-8', newline='').read()
OLD = 'No valid YouTube link found to add. Paste one or more full YouTube links.'
NEW = 'No valid YouTube link found. Paste one or more full YouTube links.'
OLDROW = ('"%s": ["जोड़ने के लिए कोई सही YouTube लिंक नहीं मिला. एक या ज़्यादा पूरे YouTube लिंक पेस्ट करें.", '
          '"ઉમેરવા માટે કોઈ સાચી YouTube લિંક મળી નહીં. એક કે વધુ પૂરી YouTube લિંક પેસ્ટ કરો."]') % OLD
NEWROW = ('"%s": ["कोई सही YouTube लिंक नहीं मिला. एक या ज़्यादा पूरे YouTube लिंक पेस्ट करें.", '
          '"કોઈ સાચી YouTube લિંક મળી નહીં. એક કે વધુ પૂરી YouTube લિંક પેસ્ટ કરો."]') % NEW
if OLDROW not in src:
    raise SystemExit('prep: the link sentence row is not in this bundle')
src = src.replace(OLDROW, NEWROW, 1)
# the Play next box wrote the error by hand: no role, and the sentence said "to add" for a button that plays next
OLDNEXT = ('      linkError.textContent = T("%s");\n'
           '      linkError.hidden = false; return;') % OLD
NEWNEXT = ('      /* Round W16: this box wrote the error by hand, so it was never an alert - and the sentence said\n'
           '         "to add" under a button that plays next. It says one sentence now, through the same helper the\n'
           '         Add to queue button uses, and that helper makes it an alert. eW16link */\n'
           '      linkSayLink(T("%s"), true); return;') % NEW
if OLDNEXT not in src:
    raise SystemExit('prep: the Play next error line is not in this bundle')
src = src.replace(OLDNEXT, NEWNEXT, 1)
src = src.replace('T("%s")' % OLD, 'T("%s")' % NEW)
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
src = open('/downloads/w16-listwords/guard-linkwords.cjs', encoding='utf-8').read()
open(path, 'w', encoding='utf-8').write(src.replace('NUM', num))
print('prep: wrote ' + path)
PYG
fi
echo "prep: the link error is one sentence for both buttons in $NEWB"
BASE=$(git rev-parse HEAD)
OLDB=$(python3 -c "import re,subprocess;n=re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0);print(' '.join([f for f in subprocess.run(['git','ls-files','app-1.*.js'],capture_output=True,text=True).stdout.split() if f!=n]))")
python3 scripts/mkpatch.py "/tmp/module-$N-linkwords.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "scripts/round-$N-linkwords-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-linkwords.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD scripts/round-$N-linkwords-prep.sh"
for d in $OLDB; do echo "delete $d"; done
echo "patch /tmp/module-$N-linkwords.py"
