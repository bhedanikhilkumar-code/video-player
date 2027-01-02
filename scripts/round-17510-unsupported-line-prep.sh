#!/bin/sh
# Round $N (unsupported link): a page with no video says what to do next, in all three languages.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N="${VP_NUM:-17510}"
GUARD="tests/round-$N-a-page-with-no-video-says-what-to-do-next.browser.cjs"
PREP="scripts/round-$N-unsupported-line-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
if ! git reset --hard --quiet HEAD; then
  echo "prep: REFUSED - the reset failed, so this tree may still be on the old tip. Nothing was written."
  exit 4
fi
git clean -fdq "app-*.js" 2>/dev/null || true
BASE_CHK=$(git rev-parse HEAD)
if git show "$BASE_CHK:index.html" | grep -q "app-2"; then :; fi
if git show "$BASE_CHK:app-2." 2>/dev/null; then :; fi
python3 - "$N" <<'PYA'
import hashlib, io, os, re, sys
N = sys.argv[1]
html = io.open('index.html', encoding='utf-8').read()
man = io.open('scripts/bundles.manifest', encoding='utf-8').read()

OLD_EN = 'This site or link is not supported.'
NEW_EN = 'That link is a page with no video on it. Open the page it came from and use its download button.'
HI = '\u0935\u0939 \u0932\u093f\u0902\u0915 \u0910\u0938\u0947 \u092a\u0947\u091c \u0915\u093e \u0939\u0948 \u091c\u093f\u0938\u092e\u0947\u0902 \u0915\u094b\u0908 \u0935\u0940\u0921\u093f\u092f\u094b \u0928\u0939\u0940\u0902 \u0939\u0948. \u091c\u093f\u0938 \u092a\u0947\u091c \u0938\u0947 \u092f\u0939 \u0932\u093f\u0902\u0915 \u0906\u092f\u093e \u0939\u0948 \u0909\u0938\u0947 \u0916\u094b\u0932\u0947\u0902 \u0914\u0930 \u0909\u0938\u0915\u093e \u0921\u093e\u0909\u0928\u0932\u094b\u0921 \u092c\u091f\u0928 \u0907\u0938\u094d\u0924\u0947\u092e\u093e\u0932 \u0915\u0930\u0947\u0902.'
GU = '\u0a8f \u0ab2\u0abf\u0a82\u0a95 \u0a8f\u0ab5\u0abe \u0aaa\u0ac7\u0a9c\u0aa8\u0ac0 \u0a9b\u0ac7 \u0a9c\u0ac7\u0aae\u0abe\u0a82 \u0a95\u0acb\u0a88 \u0ab5\u0abf\u0aa1\u0abf\u0aaf\u0acb \u0aa8\u0aa5\u0ac0. \u0a9c\u0ac7 \u0aaa\u0ac7\u0a9c\u0aa5\u0ac0 \u0a86 \u0ab2\u0abf\u0a82\u0a95 \u0a86\u0ab5\u0ac0 \u0a9b\u0ac7 \u0aa4\u0ac7 \u0a96\u0acb\u0ab2\u0acb \u0a85\u0aa8\u0ac7 \u0aa4\u0ac7\u0aa8\u0ac1\u0a82 \u0aa1\u0abe\u0a89\u0aa8\u0ab2\u0acb\u0aa1 \u0aac\u0a9f\u0aa8 \u0ab5\u0abe\u0aaa\u0ab0\u0acb.'

def bundle(n):
    m = re.search(r'app-%d\.([0-9a-f]{10})\.js' % n, html)
    if not m:
        raise SystemExit('prep: index.html names no app-%d bundle' % n)
    return 'app-%d.%s.js' % (n, m.group(1))

def relink(n, src):
    old = bundle(n)
    data = src.encode('utf-8')
    new = 'app-%d.%s.js' % (n, hashlib.sha1(data).hexdigest()[:10])
    io.open(new, 'w', encoding='utf-8', newline='').write(src)
    if new != old:
        os.remove(old)
    return old, new

# app-1 carries the dictionary row (English key + both translations).
old1 = bundle(1)
src1 = io.open(old1, encoding='utf-8', newline='').read()
row_old = '"%s": ["\u092f\u0939 \u0938\u093e\u0907\u091f \u092f\u093e \u0932\u093f\u0902\u0915 \u0938\u092e\u0930\u094d\u0925\u093f\u0924 \u0928\u0939\u0940\u0902 \u0939\u0948.", "\u0a86 \u0ab8\u0abe\u0a87\u0a9f \u0a95\u0ac7 \u0ab2\u0abf\u0a82\u0a95 \u0ab8\u0aaa\u0acb\u0ab0\u0acd\u0a9f\u0ac7\u0aa1 \u0aa8\u0aa5\u0ac0."]' % OLD_EN
row_new = '"%s": ["%s", "%s"]' % (NEW_EN, HI, GU)
if src1.count(row_old) != 1:
    raise SystemExit('prep: the dictionary row for the unsupported sentence is not where this round expects it (%d)' % src1.count(row_old))
src1 = src1.replace(row_old, row_new)
o1, n1 = relink(1, src1)

# app-2 carries the card's own map from the server's code to the sentence.
old2 = bundle(2)
src2 = io.open(old2, encoding='utf-8', newline='').read()
map_old = 'unsupported: "%s",' % OLD_EN
map_new = 'unsupported: "%s",' % NEW_EN
if src2.count(map_old) != 1:
    raise SystemExit('prep: the unsupported entry in the card map is not where this round expects it (%d)' % src2.count(map_old))
src2 = src2.replace(map_old, map_new)
o2, n2 = relink(2, src2)

html = html.replace(o1, n1).replace(o2, n2)
man = re.sub(r'app-1\.[0-9a-f]{10}\.js', n1, man)
man = re.sub(r'app-2\.[0-9a-f]{10}\.js', n2, man)
io.open('index.html', 'w', encoding='utf-8', newline='').write(html)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='').write(man)
print('prep: the unsupported sentence names what to do next in all three languages (%s -> %s, %s -> %s)' % (o1, n1, o2, n2))
PYA
cat > "$GUARD" <<'GUARD_EOF_UNSUP'
/* Round <N> (downloader): a link that is a page with no video says what to do next, in all three languages.
   Measured 2026-01-01 09:14 IST against the live server: a page with no video answers `unsupported` with "That link
   is a page with no video on it. Open the page it came from and use its download button." The card said "This site or
   link is not supported." - true, but it drops the actionable half and reads as a claim about the site, on a card whose
   own line names SoundCloud and TikTok as sites that work. The other codes keep their own sentences. */
const assert = require('node:assert/strict');
const NEW = 'That link is a page with no video on it. Open the page it came from and use its download button.';
const KEEP = {
  extract_failed: /Could not get a video from this link/i,
  youtube_blocked: /YouTube links can't be downloaded here/i,
  bad_url: /That link cannot be used/i
};
const SERVER = {
  unsupported: { code: 'unsupported', message: 'That link is a page with no video on it. Open the page it came from and use its download button.' },
  extract_failed: { code: 'extract_failed', message: 'The media request failed. Try another supported link.' },
  youtube_blocked: { code: 'youtube_blocked', message: "YouTube links can't be downloaded. Play them in the player." },
  bad_url: { code: 'bad_url', message: 'Only http/https links are supported.' }
};
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  let mode = 'unsupported';
  await require('./fixtures/dl-route.cjs').install(p, async (route) => {
    const u = new URL(route.request().url()).pathname;
    if (u === '/tasks') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ error: SERVER[mode] }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  const setLang = async (lang) => {
    await p.evaluate((l) => {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = l; pr.langPick360 = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    }, lang);
    await boot();
    await p.waitForFunction((l) => document.documentElement.lang === l, lang, { timeout: 30000 });
  };
  const say = async (code) => {
    mode = code;
    if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    await p.locator('#dlUrl').fill('https://example.com/');
    await p.locator('#dlInfoBtn').click();
    for (let i = 0; i < 40; i++) {
      const t = await p.evaluate(() => (document.getElementById('dlError') || {}).textContent || '');
      if (t.trim()) return t.trim();
      await p.waitForTimeout(250);
    }
    return '';
  };

  await setLang('en');
  assert.equal(await say('unsupported'), NEW, 'a page with no video says what to do next');
  for (const code of Object.keys(KEEP)) {
    const got = await say(code);
    assert.match(got, KEEP[code], 'the ' + code + ' sentence is unchanged: ' + JSON.stringify(got));
  }

  await setLang('hi');
  const hi = await say('unsupported');
  assert.notEqual(hi, NEW, 'the sentence is translated, not English: ' + JSON.stringify(hi));
  assert.match(hi, /\u0935\u0940\u0921\u093f\u092f\u094b/, 'the Hindi sentence says video: ' + JSON.stringify(hi));
  assert.match(hi, /\u0921\u093e\u0909\u0928\u0932\u094b\u0921/, 'and says download: ' + JSON.stringify(hi));

  await setLang('gu');
  const gu = await say('unsupported');
  assert.notEqual(gu, NEW, 'the sentence is translated, not English: ' + JSON.stringify(gu));
  assert.match(gu, /\u0ab5\u0abf\u0aa1\u0abf\u0aaf\u0acb/, 'the Gujarati sentence says video: ' + JSON.stringify(gu));
  assert.match(gu, /\u0aa1\u0abe\u0a89\u0aa8\u0ab2\u0acb\u0aa1/, 'and says download: ' + JSON.stringify(gu));

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS a page with no video says what to do next, in English, Hindi and Gujarati, and the other codes are unchanged');
});

GUARD_EOF_UNSUP
if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
NEWB1=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
NEWB2=$(python3 -c "import re;print(re.search(r'app-2\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
OLDB1=$(git show "$BASE:index.html" | grep -o 'app-1\.[0-9a-f]\{10\}\.js' | head -1)
OLDB2=$(git show "$BASE:index.html" | grep -o 'app-2\.[0-9a-f]\{10\}\.js' | head -1)
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-unsupported.py" "$BASE" "$NEWB1" "$NEWB2" "$OLDB1" "$OLDB2" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
printf 'BASEFILE_41 = "package.json %s"\nDECLARATIONS_ONLY_41 = "package.json"\n' "$PKGSHA" >> "/tmp/module-$N-unsupported.py"
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-unsupported.py"
echo "base $BASE"
echo "files $NEWB1 $NEWB2 index.html scripts/bundles.manifest package.json $GUARD $PREP"
echo "delete $OLDB1 $OLDB2"
echo "patch /tmp/module-$N-unsupported.py"
