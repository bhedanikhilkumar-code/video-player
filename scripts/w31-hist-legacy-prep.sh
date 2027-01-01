#!/bin/sh
# Round <N> (w31): the Recommended shelf keeps the history rows it can read, and says once when it drops one. Product round.
# Base-agnostic (main 10:29): the bundle is patched in place and relinked with scripts/vp-relink.cjs, which takes the name
# from index.html. Nothing here remembers a bundle name or a module path.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_ROUND_NUMBER:-${VP_NUM:?set VP_ROUND_NUMBER to the claimed round number}}"
BASE="origin/main"
# w9 ka sabaq (main 08:41): fixtures chmod a-w hote hain, is liye reset "unable to unlink ... Permission denied" se exit 128
# de sakta hai - tab tree PURANE tip par reh jata hai aur guards stale code par green dikhte hain. chmod pehle, reset fatal.
if [ -d tests/fixtures ]; then chmod -R u+w tests/fixtures; fi
if [ "${VP_NO_RESET:-0}" = "1" ]; then
  echo "stack: tree stays on $(git rev-parse --short HEAD) - previous commit ka kaam rakha gaya"
else
  git fetch -q --no-tags origin '+refs/heads/main:refs/remotes/origin/main' 2>/dev/null || git fetch -q origin
  if ! git reset --hard -q "$BASE"; then
    echo "round $N: reset to $BASE FAILED - tree is still on $(git rev-parse --short HEAD), stopping (stale tip)"
    exit 4
  fi
  echo "reset to $(git rev-parse --short HEAD) ($BASE)"
  git clean -fdq -e node_modules
  sh scripts/keep-base-bundle.sh origin/main
  for f in app-*.js; do grep -q "\"$f\"" index.html || rm -f "$f"; done
fi
OLD=$(grep -o 'app-1\(\.[0-9a-f]\{10\}\)\?\.js' index.html | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
[ -f "$OLD" ] || { echo "round $N: index.html names $OLD but the tree does not carry it - the bundles here: $(ls app-*.js | tr '\n' ' ')"; exit 1; }
# main 01:00: marker already on main = this round landed -> exit 3 (not an empty commit). A marker this prep wrote itself
# (stack continuation, no reset) is the re-apply path and carries on.
if grep -q 'legacyHistoryKeptTODAY' "$OLD"; then
  if [ "${VP_NO_RESET:-0}" = "1" ]; then
    echo "round $N: bundle already carries legacyHistoryKeptTODAY - nothing to change"
    exit 0
  fi
  echo "round $N: this round is already on main, stopping"
  exit 3
fi
cat > scripts/w31-hist-legacy-apply.py <<'W31APPLY'
"""Round <N> (w31): the Recommended shelf keeps the history rows it can read, and says once when it drops one.

Measured on the tip at 390x844: a store holding three rows an older build wrote (bare file names, the shape round 13391
keeps on purpose) plus a real file handle in the app's own store. After one reload vp-lphist.v1 was "{}" - all three rows
gone, the handle-backed one too - the shelf drew its single Continue row, and nothing on the page said a word.

Cause: the shelf's reader deletes every key that is not "file:<name>|<size>|<modified>" and writes the cleaned map back
(round 12854). Round 13391's own comment in the same bundle promises the opposite: "A row written before this round keeps
its bare name and is never rewritten by an identity row", and the shelf itself reads both shapes
(hist["file:" + k] || hist[k]). So the filter threw away rows the app still understands, silently, on the first boot of a
new build - a person coming from an older build lost their whole Recommended history.

The filter now keeps every row the shelf can read - the file key or a bare name - and drops only a row nothing can read,
and that drop is named once on the shelf's own line.
"""
import io
import os
import re

ALREADY_MARKER = 'legacyHistoryKeptTODAY'

A_ONE = '''var junk505 = 0;
      Object.keys(hist).forEach(function (k) { var p505 = String(k).split("|"); if (!hist[k] || typeof hist[k] !== "object" || p505.length < 3 || String(k).indexOf("file:") !== 0) { delete hist[k]; junk505++; } });'''

N_ONE = '''var junk505 = 0;
      /* legacyHistoryKeptTODAY */
      /* Round <N> (w31): this filter called every row not keyed "file:<name>|<size>|<modified>" junk, deleted it from the
         map and wrote the cleaned map back once - so the first boot on a new build deleted a person's whole Recommended
         history. Round 13391's own comment in this bundle promises the opposite ("A row written before this round keeps its
         bare name and is never rewritten by an identity row"), and the shelf below reads both shapes
         (hist["file:" + k] || hist[k]). A row the shelf can read is kept now; only a row nothing can read is dropped, and
         the drop is named once. Measured on the base with three legacy rows: the store was {} after one reload, no note. */
      Object.keys(hist).forEach(function (k) {
        var p505 = String(k).split("|"), e505 = hist[k];
        var ok505 = !!e505 && typeof e505 === "object" && !Array.isArray(e505);
        var file505 = ok505 && String(k).indexOf("file:") === 0 && p505.length >= 3;
        var bare505 = ok505 && String(k).indexOf("file:") !== 0 && String(k).trim() !== "" && p505.length >= 1;
        if (!file505 && !bare505) { delete hist[k]; junk505++; }
      });'''

A_TWO = '''      var p505hist16288 = 1;
      if (junk505) { try { localStorage.setItem(HK, JSON.stringify(hist)); } catch (eJ505) { if (window.vpStorageWarning276) window.vpStorageWarning276(); } }'''

N_TWO = '''      var p505hist16288 = 1;
      if (junk505) {
        try { localStorage.setItem(HK, JSON.stringify(hist)); } catch (eJ505) { if (window.vpStorageWarning276) window.vpStorageWarning276(); }
        /* Round <N> (w31): the rows this drop removed were never mentioned - the shelf simply came back shorter. It says
           once, on its own line, how many rows it could not read, so a person is not left guessing where a row went. */
        try {
          if (!window.__vpHJunkSaid505) {
            window.__vpHJunkSaid505 = true;
            var said505 = H("lpRecsMsg505");
            if (said505) {
              said505.textContent = junk505 === 1
                ? T("Skipped 1 history row this app could not read.")
                : T("Skipped {n} history rows this app could not read.").replace("{n}", String(junk505));
            }
          }
        } catch (eS505) {}
      }'''

A_THREE = '''"Skipped {n} subtitle lines whose timing or text could not be used.": ["{n} सबटाइटल पंक्तियाँ छोड़ी गईं, जिनका समय या लिखावट इस्तेमाल नहीं हो सकी.", "{n} સબટાઇટલ પંક્તિઓ છોડી, જેનો સમય કે લખાણ વાપરી શકાયું નહીં."],'''

N_THREE = A_THREE + '''
    "Skipped 1 history row this app could not read.": ["1 पुरानी पंक्ति छोड़ी गई जिसे यह ऐप पढ़ नहीं सका।", "1 જૂની પંક્તિ છોડી ગઈ જે આ ઍપ વાંચી ન શકી."],
    "Skipped {n} history rows this app could not read.": ["{n} पुरानी पंक्तियाँ छोड़ी गईं जिन्हें यह ऐप पढ़ नहीं सका।", "{n} જૂની પંક્તિઓ છોડી ગઈ જે આ ઍપ વાંચી ન શકી."],'''


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def main():
    # Base-agnostic (main 10:29): this script only edits the bundle index.html names, in place, and says nothing about the
    # name. The prep relinks it with scripts/vp-relink.cjs, which takes the name from the page, renames the file to the hash
    # of its new content, updates the page and the manifest, and prints the WHOLEFILE lines the gate needs. A prep that
    # baked the new name failed every retry once main moved and the tree carried a different app-1 bundle.
    html_now = read('index.html')
    named = re.search(r'src="(app-1(\.[a-f0-9]{10})?\.js)"', html_now)
    if not named:
        raise SystemExit('round: index.html names no app-1 bundle')
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round: index.html names ' + old + ' but the tree does not carry it')
    s = read(old)
    if ALREADY_MARKER in s:
        print('round: ' + old + ' already carries this round - nothing to do')
        return
    for name, anchor in (('filter', A_ONE), ('write-back', A_TWO), ('words', A_THREE)):
        if s.count(anchor) != 1:
            raise SystemExit('round: the ' + name + ' anchor appears ' + str(s.count(anchor)) + ' times')
    s = s.replace(A_ONE, N_ONE, 1).replace(A_TWO, N_TWO, 1).replace(A_THREE, N_THREE, 1)
    io.open(old, 'w', encoding='utf-8', newline='\n').write(s)
    print('round: patched ' + old + ' in place - the prep relinks it')


if __name__ == '__main__':
    main()
W31APPLY
VP_ROUND_NUMBER="$N" PYTHONDONTWRITEBYTECODE=1 python3 scripts/w31-hist-legacy-apply.py || exit $?
# the name is the page's, not this script's: vp-relink renames the file to the hash of its new content, points index.html at
# it, records it in scripts/bundles.manifest and prints the WHOLEFILE lines the gate needs.
node scripts/vp-relink.cjs "$OLD"
NEW=$(grep -o 'app-1\(\.[0-9a-f]\{10\}\)\?\.js' index.html | head -1)
[ -n "$NEW" ] || { echo "round $N: index.html names no app-1 bundle after the relink"; exit 1; }
node --check "$NEW"
G1="tests/round$N-legacy-history-rows-survive.browser.cjs"
cat > "$G1" <<'W31GUARD'
// Round <N> (w31): a history row an older build wrote keeps its place on the Recommended shelf. The store's reader called
// every key that is not "file:<name>|<size>|<modified>" junk, deleted it and wrote the cleaned map back once - so the first
// boot on a new build wiped a person's whole Recommended history, silently, while round 13391's own promise in the same
// bundle ("A row written before this round keeps its bare name") and the shelf's own reader (hist["file:" + k] || hist[k])
// both still understand those rows. Driven here with three legacy rows and one row nothing can read.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const n = Math.floor(Date.now() / 1000);
    localStorage.setItem('vp-lphist.v1', JSON.stringify({
      'Lecture part 2.mp4': { p: 2, t: n - 3600, d: 300 },
      'Old song.mp3': { p: 3, t: n - 7200, d: 180 },
      'New clip.mp4': { p: 1, t: n - 1800, d: 60 },
      'garbage': 'not a row'
    }));
  });
  await boot();                                  // the boot that used to empty the store
  /* poll for the three rows so a failing run names the page instead of dying on a locator timeout */
  await p.waitForFunction(() => document.querySelectorAll('#lpRecs505 .pl-item').length >= 3, null, { timeout: 10000 }).catch(() => null);
  const view = await p.evaluate(() => ({
    store: localStorage.getItem('vp-lphist.v1'),
    rows: [...document.querySelectorAll('#lpRecs505 .pl-item')].map((li) => (li.querySelector('.pl-name') || {}).textContent),
    subs: [...document.querySelectorAll('#lpRecs505 .pl-item .rec-sub')].map((e) => (e.textContent || '').trim()),
    msg: (document.getElementById('lpRecsMsg505') || {}).textContent || ''
  }));
  assert.equal(view.rows.length, 3, 'the three rows the shelf can read are all drawn: ' + JSON.stringify(view));
  assert.ok(view.rows.includes('Old song.mp3') && view.rows.includes('New clip.mp4'), 'the rows an older build wrote survive the boot: ' + JSON.stringify(view.rows));
  assert.ok(view.rows.includes('Lecture part 2.mp4'), 'the row with a saved place is drawn too: ' + JSON.stringify(view.rows));
  assert.equal(/garbage/.test(view.rows.join('|')), false, 'a row nothing can read is not drawn: ' + JSON.stringify(view.rows));
  assert.ok(/Lecture part 2\.mp4/.test(view.store) && /Old song\.mp3/.test(view.store) && /New clip\.mp4/.test(view.store), 'the readable rows stay in the store: ' + view.store);
  assert.equal(/garbage/.test(view.store), false, 'the unreadable row is dropped from the store: ' + view.store);
  assert.match(view.msg, /Skipped 1 history row this app could not read/, 'the shelf says once that it skipped a row it could not read: ' + JSON.stringify(view.msg));
  console.log('ok legacy history rows survive: ' + JSON.stringify(view.rows) + ' | ' + JSON.stringify(view.msg));
});
W31GUARD
node --check "$G1"
git rm -f "$OLD" >/dev/null 2>&1 || true
MOD="/tmp/module-$N-w31-hist-legacy.py"
python3 scripts/mkpatch.py "$MOD" "$(git rev-parse HEAD)" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest package.json \
  "$G1" scripts/w31-hist-legacy-apply.py scripts/w31-hist-legacy-prep.sh >/dev/null
echo "base $(git rev-parse HEAD)"
echo "files index.html $NEW scripts/bundles.manifest package.json $G1 scripts/w31-hist-legacy-apply.py scripts/w31-hist-legacy-prep.sh"
echo "delete $OLD"
echo "test $G1"
echo "patch $MOD"
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])')"
rm -rf tests/fixtures/__pycache__ 2>/dev/null || true
chmod a-w tests/fixtures 2>/dev/null || true
