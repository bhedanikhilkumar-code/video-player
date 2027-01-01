#!/bin/sh
# Round $N (About line and site_blocked): the card does not name a site the free server serves.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N="${VP_NUM:-17500}"
GUARD="tests/round-$N-neither-line-names-a-site-the-server-serves.browser.cjs"
PREP="scripts/round-$N-about-and-blocked-line-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
if ! git reset --hard --quiet "${VP_BASE:-HEAD}"; then
  echo "prep: REFUSED - the reset failed, so this tree may still be on the old tip. Nothing was written."
  exit 4
fi
git clean -fdq "app-*.js" 2>/dev/null || true
BASE_CHK=$(git rev-parse HEAD)
if git show "$BASE_CHK:index.html" | grep -q "such as Vimeo and Facebook"; then :; else
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - "$N" <<'PYA'
import glob, hashlib, io, os, re, sys
N = sys.argv[1]
html = io.open('index.html', encoding='utf-8').read()
man = io.open('scripts/bundles.manifest', encoding='utf-8').read()

FRAGS = [
    ('such as Vimeo and Facebook', 'such as Vimeo'),
    ('\u091c\u0948\u0938\u0947 Vimeo \u0914\u0930 Facebook', '\u091c\u0948\u0938\u0947 Vimeo'),
    ('\u0a9c\u0ac7\u0aae \u0a95\u0ac7 Vimeo \u0a85\u0aa8\u0ac7 Facebook', '\u0a9c\u0ac7\u0aae \u0a95\u0ac7 Vimeo'),
]
# the site_blocked parenthetical, in each language, matched by its shape rather than by its exact characters
PAREN = re.compile(r' \([^)]*Facebook[^)]*\)')

def bundle(n):
    m = re.search(r'app-%d\.([0-9a-f]{10})\.js' % n, html)
    if not m:
        raise SystemExit('prep: index.html names no app-%d bundle' % n)
    return 'app-%d.%s.js' % (n, m.group(1))

changed = []
for n in (1, 2):
    old = bundle(n)
    src = io.open(old, encoding='utf-8', newline='').read()
    hits = 0
    for a, b in FRAGS:
        hits += src.count(a)
        src = src.replace(a, b)
    hits += len(PAREN.findall(src))
    src = PAREN.sub('', src)
    if not hits:
        continue
    data = src.encode('utf-8')
    new = 'app-%d.%s.js' % (n, hashlib.sha1(data).hexdigest()[:10])
    io.open(new, 'w', encoding='utf-8', newline='').write(src)
    os.remove(old)
    html = html.replace(old, new)
    man = re.sub(r'app-%d\.[0-9a-f]{10}\.js' % n, new, man)
    changed.append((old, new, hits))

if len(changed) != 2:
    raise SystemExit('prep: expected both app-1 and app-2 to carry the Facebook claim, changed %d' % len(changed))
for a, b in FRAGS[:1]:
    html = html.replace(a, b)
io.open('index.html', 'w', encoding='utf-8', newline='').write(html)
io.open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='').write(man)
for old, new, hits in changed:
    print('prep: %s -> %s (%d fragment(s))' % (old, new, hits))
PYA
cat > "$GUARD" <<'GUARD_EOF_ABOUT3'
/* Round <N> (About line and site_blocked): the card does not name a site the free server serves.
   Measured against the live server 2026-01-01 08:48-08:50 IST: a public Facebook video resolved 3/3 (title "How to
   Share With Just Friends", 74.304 s) and a real download finished at 5,388,007 bytes, while two Vimeo links failed
   with extract_failed. The About line named Facebook among the sites that block the free server, and so did the card's
   own sentence for the server's site_blocked code - both in English, Hindi and Gujarati. */
const assert = require('node:assert/strict');
const SERVER = {
  site_blocked: { code: 'site_blocked', message: 'The site blocked the free server.' },
  extract_failed: { code: 'extract_failed', message: 'The media request failed. Try another supported link.' },
  youtube_blocked: { code: 'youtube_blocked', message: "YouTube links can't be downloaded. Play them in the player." },
  bad_url: { code: 'bad_url', message: 'Only http/https links are supported.' }
};
const KEEP = {
  extract_failed: /Could not get a video from this link/i,
  youtube_blocked: /YouTube links can't be downloaded here/i,
  bad_url: /That link cannot be used/i
};
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  let mode = 'site_blocked';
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
  const openDl = async () => {
    if (await p.locator('#dl').evaluate(el => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  };
  const about = () => p.evaluate(() => (document.getElementById('dlAboutHint') || {}).textContent || '');
  const say = async (code) => {
    mode = code;
    await openDl();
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
  const enAbout = await about();
  assert.ok(!/Facebook/i.test(enAbout), 'the About line does not name Facebook: ' + JSON.stringify(enAbout));
  assert.match(enAbout, /free server/i, 'and still says what the free server can refuse');
  const enBlocked = await say('site_blocked');
  assert.ok(!/Facebook/i.test(enBlocked), 'the site_blocked sentence does not name Facebook: ' + JSON.stringify(enBlocked));
  assert.match(enBlocked, /blocked the free server/i, 'and still says the site blocked it: ' + JSON.stringify(enBlocked));
  assert.match(enBlocked, /another site/i, 'and still says to try another site: ' + JSON.stringify(enBlocked));
  for (const code of Object.keys(KEEP)) {
    const got = await say(code);
    assert.match(got, KEEP[code], 'the ' + code + ' sentence is unchanged: ' + JSON.stringify(got));
  }

  await setLang('hi');
  const hiAbout = await about();
  assert.ok(!/Facebook/i.test(hiAbout), 'the Hindi About line does not name Facebook: ' + JSON.stringify(hiAbout));
  assert.match(hiAbout, /Vimeo/, 'and still names the site that blocks: ' + JSON.stringify(hiAbout));
  const hiBlocked = await say('site_blocked');
  assert.ok(!/Facebook/i.test(hiBlocked), 'the Hindi site_blocked sentence does not name Facebook: ' + JSON.stringify(hiBlocked));
  assert.match(hiBlocked, /[\u0900-\u097F]/, 'and is still Hindi: ' + JSON.stringify(hiBlocked));

  await setLang('gu');
  const guAbout = await about();
  assert.ok(!/Facebook/i.test(guAbout), 'the Gujarati About line does not name Facebook: ' + JSON.stringify(guAbout));
  assert.match(guAbout, /Vimeo/, 'and still names the site that blocks: ' + JSON.stringify(guAbout));
  const guBlocked = await say('site_blocked');
  assert.ok(!/Facebook/i.test(guBlocked), 'the Gujarati site_blocked sentence does not name Facebook: ' + JSON.stringify(guBlocked));
  assert.match(guBlocked, /[\u0A80-\u0AFF]/, 'and is still Gujarati: ' + JSON.stringify(guBlocked));

  assert.deepEqual(errors, [], 'no page errors');
  console.log('PASS neither the About line nor the site_blocked sentence names a site the free server serves, in English, Hindi and Gujarati, and the other codes are unchanged');
});

GUARD_EOF_ABOUT3
if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE="${VP_BASE:-$(git rev-parse HEAD)}"
NEWB1=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
NEWB2=$(python3 -c "import re;print(re.search(r'app-2\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
OLDB1=$(git show "$BASE:index.html" | grep -o 'app-1\.[0-9a-f]\{10\}\.js' | head -1)
OLDB2=$(git show "$BASE:index.html" | grep -o 'app-2\.[0-9a-f]\{10\}\.js' | head -1)
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-about-blocked.py" "$BASE" "$NEWB1" "$NEWB2" "$OLDB1" "$OLDB2" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
printf 'BASEFILE_41 = "package.json %s"\nDECLARATIONS_ONLY_41 = "package.json"\n' "$PKGSHA" >> "/tmp/module-$N-about-blocked.py"
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-about-blocked.py"
echo "base $BASE"
echo "files $NEWB1 $NEWB2 index.html scripts/bundles.manifest package.json $GUARD $PREP"
echo "delete $OLDB1 $OLDB2"
echo "patch /tmp/module-$N-about-blocked.py"
