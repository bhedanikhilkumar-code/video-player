#!/bin/sh
# Round <N> (w31): one file is one row on the Recommended shelf, whatever shape an older build keyed it under. Product round.
# Base-agnostic: the bundle index.html names is patched in place and relinked with scripts/vp-relink.cjs.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_ROUND_NUMBER:-${VP_NUM:?set VP_ROUND_NUMBER to the claimed round number}}"
BASE="origin/main"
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
cp "$0" scripts/w31-legacy-dup-prep.sh
OLD=$(grep -o 'app-1\(\.[0-9a-f]\{10\}\)\?\.js' index.html | head -1)
[ -n "$OLD" ] || { echo "round $N: index.html names no app-1 bundle"; exit 1; }
[ -f "$OLD" ] || { echo "round $N: index.html names $OLD but the tree does not carry it - here: $(ls app-*.js | tr '\n' ' ')"; exit 1; }
if grep -q 'legacyPlaceOneRowTODAY' "$OLD"; then
  if [ "${VP_NO_RESET:-0}" = "1" ]; then
    echo "round $N: bundle already carries legacyPlaceOneRowTODAY - nothing to change"
    exit 0
  fi
  echo "round $N: this round is already on main, stopping"
  exit 3
fi
cat > scripts/w31-legacy-dup-apply.py <<'W31APPLY'
"""Round <N> (w31): one file is one row on the Recommended shelf, whatever shape an older build keyed it under.

Measured on the tip: a place an older build wrote ("<name>|<size>|<modified>", no "file:" prefix) plus the bare-name history
row for the same file, and the shelf drew that file twice - "Lecture part 2.mp4 / Continue from 1:34" and
"Lecture part 2.mp4 / Opened 2 times · 5:00".

Cause: round 12992 gave the two stores one identity ("<name>|<size>|<modified>" against "file:<name>|<size>|<modified>") and
both passes mark that pair, so the Continue row and the Opened row see each other. A place keyed before that identity has no
"file:" prefix, so the pair it marks is "name|size|modified" and "file:name|size|modified" - neither is the bare name the
older history row is keyed by, and the same file is listed twice.

The bare name is the only thing the two stores share for a row that predates the identity key, so the Continue pass marks it
too. A legacy history store holds one row per name (round 13391: "a name cannot be attributed to a file"), so nothing else is
folded, and nothing is deleted from either store.
"""
import io
import os
import re

ALREADY_MARKER = 'legacyPlaceOneRowTODAY'

A_TWO = '''var d = (hist[hk505c] && hist[hk505c].d) || (hist[k] && hist[k].d), sub = T("Continue from ") + fmt(secs);'''

N_TWO = '''/* Round <N> (w31): the length the Continue row needs was looked up under the place key and its identity form, and a row an
           older build wrote is under the bare name - so the row said "Continue from 1:34" with no percentage, the same gap
           round 12992 closed for the identity key. The bare name is read too. */
        var d = (hist[hk505c] && hist[hk505c].d) || (hist[k] && hist[k].d) || (hist[name] && hist[name].d), sub = T("Continue from ") + fmt(secs);'''

A_ONE = '''seen[k] = 1; seen[hk505c] = 1;'''

N_ONE = '''seen[k] = 1; seen[hk505c] = 1;
        /* legacyPlaceOneRowTODAY */
        /* Round <N> (w31): a place an older build wrote is keyed "<name>|<size>|<modified>" and the history row it belongs to
           is keyed by the bare name, so neither mark above matched it and the same file was drawn twice - once as Continue,
           once as Opened. The bare name is the only thing the two stores share for a row that predates the identity key, so
           it is marked too; a legacy history store holds one row per name, so nothing else is folded. */
        if (String(k).indexOf("file:") !== 0) seen[name] = 1;'''


def read(p):
    return io.open(p, encoding='utf-8').read()


def main():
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
    for name, anchor in (('seen-mark', A_ONE), ('length lookup', A_TWO)):
        if s.count(anchor) != 1:
            raise SystemExit('round: the ' + name + ' anchor appears ' + str(s.count(anchor)) + ' times')
    s = s.replace(A_ONE, N_ONE, 1).replace(A_TWO, N_TWO, 1)
    io.open(old, 'w', encoding='utf-8', newline='\n').write(s)
    print('round: patched ' + old + ' in place - the prep relinks it')


if __name__ == '__main__':
    main()
W31APPLY
VP_ROUND_NUMBER="$N" PYTHONDONTWRITEBYTECODE=1 python3 scripts/w31-legacy-dup-apply.py || exit $?
node scripts/vp-relink.cjs "$OLD"
NEW=$(grep -o 'app-1\(\.[0-9a-f]\{10\}\)\?\.js' index.html | head -1)
[ -n "$NEW" ] || { echo "round $N: index.html names no app-1 bundle after the relink"; exit 1; }
node --check "$NEW"
G1="tests/round$N-one-file-one-row-legacy-keys.browser.cjs"
cat > "$G1" <<'W31GUARD'
// Round <N> (w31): one file is one row on the Recommended shelf, whatever shape an older build keyed its place and history
// row under. Round 12992 closed this for the identity key ("<name>|<size>|<modified>" against "file:<name>|<size>|<modified>")
// and both passes mark that pair. A place an older build wrote carries no "file:" prefix, so neither mark matched the bare
// history row and the same file was drawn twice: once as Continue, once as Opened (measured: two rows for one file).
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const n = Math.floor(Date.now() / 1000);
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify({ 'Lecture part 2.mp4|123456': 94 }));
    localStorage.setItem('vp-lphist.v1', JSON.stringify({
      'Lecture part 2.mp4': { p: 2, t: n - 3600, d: 300 },
      'Old song.mp3': { p: 3, t: n - 7200, d: 180 }
    }));
  });
  await boot();
  await p.waitForFunction(() => document.querySelectorAll('#lpRecs505 .pl-item').length > 0, null, { timeout: 10000 }).catch(() => null);
  const view = await p.evaluate(() => ({
    rows: [...document.querySelectorAll('#lpRecs505 .pl-item')].map((li) => ({ name: (li.querySelector('.pl-name') || {}).textContent, sub: (li.querySelector('.rec-sub') || {}).textContent })),
    store: localStorage.getItem('vp-lphist.v1')
  }));
  assert.equal(view.rows.length, 2, 'one file with a saved place is one row, and the other file is its own: ' + JSON.stringify(view.rows));
  assert.equal(view.rows[0].name, 'Lecture part 2.mp4', 'the Continue row comes first: ' + JSON.stringify(view.rows));
  assert.ok(/^Continue from 1:34/.test(view.rows[0].sub), 'the Continue row keeps its place: ' + JSON.stringify(view.rows[0]));
  assert.ok(view.rows[0].sub.indexOf('31%') > -1, 'the Continue row still shows the percentage it reads from the history row: ' + JSON.stringify(view.rows[0]));
  assert.equal(view.rows[1].name, 'Old song.mp3', 'the file with no saved place keeps its own row: ' + JSON.stringify(view.rows));
  assert.ok(/Opened 3 times/.test(view.rows[1].sub), 'that row still counts its opens: ' + JSON.stringify(view.rows[1]));
  assert.ok(/"Lecture part 2\.mp4"/.test(view.store) && /"Old song\.mp3"/.test(view.store), 'folding the two rows did not delete anything from the store: ' + view.store);
  console.log('ok one file one row for legacy keys: ' + JSON.stringify(view.rows));
});
W31GUARD
node --check "$G1"
git rm -f "$OLD" >/dev/null 2>&1 || true
MOD="/tmp/module-$N-w31-legacy-dup.py"
python3 scripts/mkpatch.py "$MOD" "$(git rev-parse "$BASE")" \
  index.html "$NEW" "$OLD" scripts/bundles.manifest package.json \
  "$G1" scripts/w31-legacy-dup-apply.py scripts/w31-legacy-dup-prep.sh >/dev/null
echo "base $(git rev-parse "$BASE")"
echo "files index.html $NEW scripts/bundles.manifest package.json $G1 scripts/w31-legacy-dup-apply.py scripts/w31-legacy-dup-prep.sh"
echo "delete $OLD"
echo "test $G1"
echo "patch $MOD"
echo "version - tree $(python3 -c 'import json;print(json.load(open("package.json"))["version"])')"
rm -rf tests/fixtures/__pycache__ 2>/dev/null || true
chmod a-w tests/fixtures 2>/dev/null || true
