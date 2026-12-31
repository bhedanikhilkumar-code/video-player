#!/bin/sh
# Round 17213 (downloader): a row that waited thirty seconds says thirty seconds, not a minute.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=17213
GUARD="tests/round17213-a-row-that-waited-thirty-seconds-says-thirty-seconds.browser.cjs"
REP1="tests/round14423-a-search-and-a-filter-together-print-the-numbers-on-the-screen.browser.cjs"
REP2="tests/round14715-an-undo-says-what-it-did.browser.cjs"
PREP="scripts/round-$N-thirty-seconds-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
OLDB2=$(git ls-files 'app-2.*.js')
OLDB1=$(git ls-files 'app-1.*.js')
python3 - "$OLDB2" <<'PYMK'
import sys
src = open(sys.argv[1], encoding='utf-8').read()
if 'Round 17213 (downloader): a pasted link whose lookup had not answered' in src:
    print('prep: this round is already on main, stopping')
    sys.exit(3)
PYMK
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
        print('prep: already - app-%d already carries the round (%s)' % (n, marker))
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

OLD_LINE = '        wait13968.textContent = T("Still waking the free server - this is taking longer than a minute."); right.appendChild(wait13968);'
NEW_LINE = ('        /* Round 17213 (downloader): a pasted link whose lookup had not answered by the batch\'s own thirty-second deadline got the\n'
            '           row above with the card\'s SIXTY-second sentence on it - and the flag was never cleared, so the row went on saying the\n'
            '           server was still waking after it had answered and the file was finished. Measured at 2026-01-01 00:51-00:53 IST with a\n'
            '           lookup that never answers and a download that does: at 30.6 s the row read "Video - vimeo.com / Downloading 0% / Still\n'
            '           waking the free server - this is taking longer than a minute.", and with the download answered done the finished row read\n'
            '           "Save ... Still waking the free server - this is taking longer than a minute. x". Thirty seconds is not longer than a\n'
            '           minute, and a server that answered is not still waking. The row says what happened now, as a past event that stays true\n'
            '           for as long as the row is on screen. */\n'
            '        wait13968.textContent = T("The free server did not answer in thirty seconds, so the app never looked inside this link."); right.appendChild(wait13968);')

def app2(src):
    if src.count(OLD_LINE) != 1:
        raise SystemExit('prep: REFUSED - the thirty-second row line matched ' + str(src.count(OLD_LINE)) + ' time(s), not once')
    return src.replace(OLD_LINE, NEW_LINE, 1)

OLD_KEY = '   "Still waking the free server - this is taking longer than a minute.":'
NEW_ROW = ('   /* Round 17213 (downloader): the batch\'s thirty-second row said the card\'s sixty-second sentence, and went on saying it\n'
           '      after the server answered. The row has its own sentence now, and this is the row\'s words in the two languages beside it. */\n'
           '   "The free server did not answer in thirty seconds, so the app never looked inside this link.": ["\u092b\u094d\u0930\u0940 \u0938\u0930\u094d\u0935\u0930 \u0928\u0947 \u0924\u0940\u0938 \u0938\u0947\u0915\u0902\u0921 \u092e\u0947\u0902 \u091c\u0935\u093e\u092c \u0928\u0939\u0940\u0902 \u0926\u093f\u092f\u093e, \u0907\u0938\u0932\u093f\u090f \u0910\u092a \u0907\u0938 \u0932\u093f\u0902\u0915 \u0915\u0947 \u0905\u0902\u0926\u0930 \u0928\u0939\u0940\u0902 \u0926\u0947\u0916 \u092a\u093e\u092f\u093e.", "\u0aab\u0acd\u0ab0\u0ac0 \u0ab8\u0ab0\u0acd\u0ab5\u0ab0\u0ac7 \u0aa4\u0acd\u0ab0\u0ac0\u0ab8 \u0ab8\u0ac7\u0a95\u0aa8\u0acd\u0aa1\u0aae\u0abe\u0a82 \u0a9c\u0ab5\u0abe\u0aac \u0a86\u0aaa\u0acd\u0aaf\u0acb \u0aa8\u0ab9\u0ac0\u0a82, \u0aa4\u0ac7\u0aa5\u0ac0 \u0a8f\u0aaa \u0a86 \u0ab2\u0abf\u0a82\u0a95\u0aa8\u0ac0 \u0a85\u0a82\u0aa6\u0ab0 \u0a9c\u0acb\u0a88 \u0ab6\u0a95\u0ac0 \u0aa8\u0ab9\u0ac0\u0a82."],')

def app1(src):
    lines = src.split('\n')
    out, added = [], 0
    for ln in lines:
        out.append(ln)
        if OLD_KEY in ln and added == 0:
            out.append(NEW_ROW); added += 1
    if added != 1:
        raise SystemExit('prep: REFUSED - the dictionary anchor matched ' + str(added) + ' time(s), wanted 1')
    return '\n'.join(out)

o2, n2 = rewrite(2, app2, 'Round 17213 (downloader): a pasted link whose lookup had not answered')
o1, n1 = rewrite(1, app1, 'The free server did not answer in thirty seconds')
open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(man)
for f in sorted(os.listdir('.')):
    if re.match(r'app-[0-9]\.[0-9a-f]{10}\.js$', f) and ('"' + f + '"') not in html:
        os.remove(f); print('prep: removed stray ' + f)
print('prep: app-2 ' + o2 + ' -> ' + n2)
print('prep: app-1 ' + o1 + ' -> ' + n1)
print('prep: the thirty-second row says thirty seconds, with its Hindi and Gujarati rows')
PYKQ

cp /tmp/kitbulk-guard.cjs "$GUARD"
cp /workspace/kit-playwright-path/round14423-a-search-and-a-filter-together-print-the-numbers-on-the-screen.browser.cjs "$REP1"
cp /workspace/kit-playwright-path/round14715-an-undo-says-what-it-did.browser.cjs "$REP2"
python3 - <<'PYCK'
for p, marker in (('tests/round14423-a-search-and-a-filter-together-print-the-numbers-on-the-screen.browser.cjs', 'function vpChromiumKit'),
                  ('tests/round14715-an-undo-says-what-it-did.browser.cjs', 'function vpChromiumKit')):
    s = open(p, encoding='utf-8').read()
    if marker not in s:
        raise SystemExit('prep: REFUSED - the repair did not arrive in ' + p)
    if "process.env.VP_PLAYWRIGHT || '/tmp/vbr-fast" in s:
        raise SystemExit('prep: REFUSED - ' + p + ' still asks for another lane\'s path at require')
print('prep: both test-only repairs ask their own tree for playwright')
PYCK

if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
NEWB2=$(python3 -c "import re;print(re.search(r'app-2\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
NEWB1=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-thirty-seconds.py" "$BASE" "$NEWB2" "$OLDB2" "$NEWB1" "$OLDB1" index.html scripts/bundles.manifest "$GUARD" "$PREP" "$REP1" "$REP2" >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
printf 'BASEFILE_41 = "package.json %s"\nDECLARATIONS_ONLY_41 = "package.json"\n' "$PKGSHA" >> "/tmp/module-$N-thirty-seconds.py"
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-thirty-seconds.py"
echo "base $BASE"
echo "files $NEWB2 $NEWB1 index.html scripts/bundles.manifest package.json $GUARD $PREP $REP1 $REP2"
echo "delete $OLDB2 $OLDB1"
echo "patch /tmp/module-$N-thirty-seconds.py"
