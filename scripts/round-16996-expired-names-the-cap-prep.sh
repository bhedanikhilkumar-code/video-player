#!/bin/sh
# Round 16996 (downloader): the expired-link line names the file cap as well as the minutes.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=16996
GUARD="tests/round919-play-last-download-says-why.browser.cjs"
PREP="scripts/round-$N-expired-names-the-cap-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
OLDB2=$(git ls-files 'app-2.*.js')
OLDB1=$(git ls-files 'app-1.*.js')
python3 - "$N" <<'PYKQ'
import hashlib, os, re, sys
html = open('index.html', encoding='utf-8').read()
man = open('scripts/bundles.manifest', encoding='utf-8').read()

def bundle_name(n):
    m = re.search(r'app-%d\.([0-9a-f]{10})\.js' % n, html)
    if not m:
        raise SystemExit('prep: index.html names no app-%d bundle' % n)
    return 'app-%d.%s.js' % (n, m.group(1))

def rewrite(n, transform, marker):
    global html, man
    old = bundle_name(n)
    src = open(old, encoding='utf-8', newline='').read()
    if marker in src:
        return old, old
    src = transform(src)
    data = src.encode('utf-8')
    new = 'app-%d.%s.js' % (n, hashlib.sha1(data).hexdigest()[:10])
    if new != old:
        open(new, 'wb').write(data)
        os.remove(old)
        html = html.replace(old, new, 1)
        man = re.sub(r'^app-%d\.[0-9a-f]{10}\.js [0-9a-f]{10}$' % n, new + ' ' + new.split('.')[1], man, count=1, flags=re.M)
    return old, new

def app2(src):
    OLD = '  var dlExpired919 = "This download link has expired - the server keeps each file for 15 minutes. Download it again here.";'
    NEW = ('  /* Round 16996 (downloader): the expired line blamed the fifteen minutes for every dead link. The free server also keeps\n'
           '     only the last 8 files (server/app.py MAX_RETAINED), so a ninth download drops the oldest in minutes - the row has said\n'
           '     so since round 16215, the card and the player line did not. Both now name the cap and the minutes, in the row\'s words. */\n'
           '  var dlExpired919 = "This download link has expired - the server keeps the last " + DL_KEEP_N16215 + " files for 15 minutes. Download it again here.";')
    if src.count(OLD) != 1:
        raise SystemExit('prep: REFUSED - the expired line matched ' + str(src.count(OLD)) + ' time(s), not once')
    return src.replace(OLD, NEW, 1)

def app1(src):
    OLD_KEY = '"This download link has expired - the server keeps each file for 15 minutes. Download it again here.":'
    lines = src.split('\n')
    out = []
    added = 0
    for ln in lines:
        out.append(ln)
        if OLD_KEY in ln:
            NEW_KEY = '"This download link has expired - the server keeps the last 8 files for 15 minutes. Download it again here.":'
            row = ln.replace(OLD_KEY, NEW_KEY, 1)
            row = row.replace('\u0938\u0930\u094d\u0935\u0930 \u0939\u0930 \u092b\u093c\u093e\u0907\u0932 15 \u092e\u093f\u0928\u091f \u0930\u0916\u0924\u093e \u0939\u0948',
                              '\u0938\u0930\u094d\u0935\u0930 \u0938\u093f\u0930\u094d\u092b\u093c \u0905\u0902\u0924\u093f\u092e 8 \u092b\u093c\u093e\u0907\u0932\u0947\u0902 15 \u092e\u093f\u0928\u091f \u0924\u0915 \u0930\u0916\u0924\u093e \u0939\u0948', 1)
            row = row.replace('\u0ab8\u0ab0\u0acd\u0ab5\u0ab0 \u0aa6\u0ab0\u0ac7\u0a95 \u0aab\u0abe\u0a87\u0ab2 15 \u0aae\u0abf\u0aa8\u0abf\u0a9f \u0ab0\u0abe\u0a96\u0ac7 \u0a9b\u0ac7',
                              '\u0ab8\u0ab0\u0acd\u0ab5\u0ab0 \u0aab\u0a95\u0acd\u0aa4 \u0a9b\u0ac7\u0ab2\u0acd\u0ab2\u0ac0 8 \u0aab\u0abe\u0a87\u0ab2\u0acb 15 \u0aae\u0abf\u0aa8\u0abf\u0a9f \u0ab8\u0ac1\u0aa7\u0ac0 \u0ab0\u0abe\u0a96\u0ac7 \u0a9b\u0ac7', 1)
            if row == ln:
                raise SystemExit('prep: REFUSED - the new dictionary row came out unchanged')
            out.append(row); added += 1
    if added != 1:
        raise SystemExit('prep: REFUSED - ' + str(added) + ' dictionary row(s) added, wanted 1')
    return '\n'.join(out)

o2, n2 = rewrite(2, app2, 'Round 16996 (downloader): the expired line blamed')
o1, n1 = rewrite(1, app1, 'keeps the last 8 files for 15 minutes. Download it again here.')
open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(man)
for f in sorted(os.listdir('.')):
    if re.match(r'app-[0-9]\.[0-9a-f]{10}\.js$', f) and ('"' + f + '"') not in html:
        os.remove(f); print('prep: removed stray ' + f)
print('prep: app-2 ' + o2 + ' -> ' + n2)
print('prep: app-1 ' + o1 + ' -> ' + n1)
print('prep: the expired line names the cap and the minutes, with its Hindi and Gujarati rows')
PYKQ

python3 - <<'PY919'
p = 'tests/round919-play-last-download-says-why.browser.cjs'
s = open(p, encoding='utf-8').read()
OLD = "const EXPIRED = 'This download link has expired - the server keeps each file for 15 minutes. Download it again here.';"
NEW = ("// Round 16996 (downloader): the line names the file cap as well as the minutes, because a ninth download drops the\n"
       "// oldest file in minutes - the row has said so since round 16215.\n"
       "const EXPIRED = 'This download link has expired - the server keeps the last 8 files for 15 minutes. Download it again here.';")
if s.count(OLD) != 1:
    raise SystemExit('prep: REFUSED - 919s constant matched ' + str(s.count(OLD)) + ' time(s), not once')
s = s.replace(OLD, NEW, 1)
SEAT = "  assert.equal(gone.player, EXPIRED, 'the player names the fifteen minutes instead of blaming the address');"
if s.count(SEAT) != 1:
    raise SystemExit('prep: REFUSED - 919s first claim matched ' + str(s.count(SEAT)) + ' time(s), not once')
ADD = ("  assert.match(gone.download, /last 8 files/i, 'the line names the file cap too, because a ninth download drops the oldest file in minutes: ' + gone.download);\n"
       + SEAT)
s = s.replace(SEAT, ADD, 1)
open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('prep: 919 asks the line to name the cap before it asks it to name the minutes')
PY919

if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
NEWB2=$(python3 -c "import re;print(re.search(r'app-2\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
NEWB1=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-expired-cap.py" "$BASE" "$NEWB2" "$OLDB2" "$NEWB1" "$OLDB1" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
printf 'BASEFILE_10 = "package.json %s"\nDECLARATIONS_ONLY_10 = "package.json"\n' "$PKGSHA" >> "/tmp/module-$N-expired-cap.py"
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_11 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-expired-cap.py"
echo "base $BASE"
echo "files $NEWB2 $NEWB1 index.html scripts/bundles.manifest $GUARD $PREP"
echo "delete $OLDB2 $OLDB1"
echo "patch /tmp/module-$N-expired-cap.py"
