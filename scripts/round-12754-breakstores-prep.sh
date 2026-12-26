#!/bin/sh
# Round 12754 (w3-storage): the two stores the break reminder keeps are named on the storage card, and listed as
# this-device-only. The prep re-applies the round onto the base the tree's own HEAD holds, relinks the bundle, writes
# the round's test and its message files if they are not there, and prints the plan land.py reads.
#
# The number is the one in this file's own name; every file of the round carries it. A bundle round rewrites index.html
# and renames app-1, so this is how the round re-applies itself onto whatever base the lock holds. It does NOT fetch:
# a fetch here moves origin/main past the tree the lock holds, and the in-lock gate then reads the tree as removing
# another lane's commits.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-breakstores-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
for f in app-1.*.js; do git cat-file -e "$BASE:$f" 2>/dev/null || { echo "prep: removing stray bundle $f" >&2; rm -f "$f"; }; done
OLDB=$(git ls-tree --name-only "$BASE" | grep '^app-1\.' | head -1)
[ -n "$OLDB" ] || { echo "prep: the base carries no app-1 bundle" >&2; exit 3; }
python3 "scripts/round-$N-breakstores-apply.py" || exit $?
node scripts/vp-relink.cjs "$OLDB" >/dev/null
NEWB=$(ls app-1.*.js)
TEST="tests/round$N-the-break-stores-are-named-on-the-storage-card.browser.cjs"
cat > "$TEST" <<'TESTFILE'
// Round 12754 (w3-storage): the two stores the break reminder keeps have names on the storage card.
//
// The storage check card lists the biggest stores on the device by the name the app has for them, and a store
// with no name reads "Other data (vp-...)" - the one place the app shows a person a raw key. vp-breakwatch.v1
// (the watching counted since the last break, round 10738) and vp-break301.v1 (the end time of a break running
// right now, round 10757) were written by the page and had no name, so a person who opened the card while either
// held anything read "Other data (vp-breakwatch.v1)".
//
// Measured on the tip: with vp-breakwatch.v1 the only store on the device beside prefs and the tour flag, the
// card's first row read "Other data (vp-breakwatch.v1)1 KB" and __vpStoreName9462 answered "" for both keys.
// After this round the row reads "Break reminder count" and both keys answer with their own name.
//
// The second store's row cannot be driven the same way: a vp-break301.v1 holding a time in the future opens the
// break card at boot and a time in the past is deleted on boot, so the name is read through the same function the
// card paints from instead.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-breakwatch.v1', JSON.stringify({ sec: 180, at: Date.now() }));
  });
  await boot();
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const card = await p.evaluate(() => {
    const panel = document.getElementById('storChkPanel');
    const name = window.__vpStoreName9462;
    return {
      rows: [...panel.querySelectorAll('.bin-row')].map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim()),
      watch: name ? name('vp-breakwatch.v1') : '(no namer)',
      brk: name ? name('vp-break301.v1') : '(no namer)',
      kept: localStorage.getItem('vp-breakwatch.v1') !== null,
    };
  });
  assert.ok(card.kept, 'the watching store is still on the device when the card is read: ' + JSON.stringify(card));
  const watchRow = card.rows.find((r) => r.indexOf('Break reminder count') === 0);
  assert.ok(watchRow, 'the card lists the watching store under its name: ' + JSON.stringify(card.rows));
  const otherRow = card.rows.find((r) => r.indexOf('Other data (vp-breakwatch.v1)') >= 0);
  assert.equal(otherRow, undefined, 'and no row calls it other data: ' + JSON.stringify(card.rows));
  assert.equal(card.watch, 'Break reminder count', 'the name the card paints from: ' + card.watch);
  assert.equal(card.brk, 'Break in progress', 'the break in progress has a name too: ' + card.brk);
  assert.deepEqual(errors, []);
  console.log('PASS the break stores are named on the storage card: ' + watchRow);
}).catch((error) => { console.error(error); process.exitCode = 1; });
TESTFILE
NOTE="docs/lane-notes/w3.md"
if ! grep -q "^## Round $N (w3-storage)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w3-storage): the two stores the break reminder keeps have names

Three guards were red on the tip for one cause, and none of them had been read next to the others: round9195 (every store
Reset all settings clears has a name on the storage check card) named \`vp-breakwatch.v1\`, round9487 (every store is either
carried by the backup or listed as device-only) named both \`vp-breakwatch.v1\` and \`vp-break301.v1\`, and round8269 (the
reset clears no store a restore cannot bring back) named the first. One store written by the page after all four lists
existed, and one more written after two of them.

Neither belongs in a backup, and the reason is the one \`vp-sleep-end.v1\` already carries: \`vp-breakwatch.v1\` is the
watching counted since the last break in this sitting - the app itself drops it after ten minutes away - and
\`vp-break301.v1\` is the end time of a break running right now, on this device's clock. Carried to another phone they
would restore a sitting that never happened there. So they are named on the card, listed as device-only with those
reasons, and exempted from the reset-versus-backup scan with the same words.

Three red guards can be one defect, and the sweep will never say so: it names them one at a time, and each of these three
was reporting a different symptom of the same two missing names. Reading what a guard is missing is what turns three reds
into one cause; a budget that counts failures sees three.

Two more things this round paid for, both worth keeping:
- a guard that reads a row's whole text cannot tell a named row from an unnamed one: before the fix the row read
  "Other data (vp-breakwatch.v1)1 KB", and after it the raw key is gone entirely, so the assertion had to move from "the
  row mentions the key" to "the row starts with the name and no row calls it other data". A fix that removes the string a
  test looked for is a red on green code, and it is the test that is wrong.
- the second store cannot be driven through the card: a \`vp-break301.v1\` holding a future time opens the break card at
  boot and one holding a past time is deleted at boot, so its name is read through \`__vpStoreName9462\`, the function the
  card paints from, rather than through a row that may not be on screen.
LANENOTE
fi
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w3-storage): the two stores the break reminder keeps are named on the storage card" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w3-storage): the two stores the break reminder keeps are named on the storage card" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The storage check card names every store it lists, and a store with no name reads "Other data (vp-...)" - the one place the
app shows a person a raw key. Two stores the page writes had no name: vp-breakwatch.v1, the watching counted since the last
break (round 10738), and vp-break301.v1, the end time of a break running right now (round 10757).

Measured on the tip with vp-breakwatch.v1 the only store on the device beside prefs and the tour flag: the card's row read
"Other data (vp-breakwatch.v1) 1 KB" and __vpStoreName9462 answered "" for both keys. Three guards were already red on it:
round9195 (every store the reset clears has a name on the card), round9487 (every store is carried by the backup or listed
as device-only) and round8269 (Reset all settings clears no store a restore cannot bring back).

Both are named now, with Hindi and Gujarati rows like every other name on that card, and both are listed as this-device-only
with the reason vp-sleep-end.v1 already carries: the watching is a count for this sitting - the app drops it after ten
minutes away - and a break's end is an absolute time on this device's clock, so carrying either to another phone would
restore a sitting that never happened there. The watching store is exempted from the reset-versus-backup scan for the same
reason.

Proved by driving it: tests/round$N-the-break-stores-are-named-on-the-storage-card.browser.cjs seeds that one store and
opens the card. On the tree before this round the row reads "Other data (vp-breakwatch.v1) 1 KB" and the test fails by
name; on it the row reads "Break reminder count", no row calls it other data, and both keys answer with their names.

User-facing: the storage card names the break reminder's stores instead of showing a raw key - before, a person checking
what the app keeps read "Other data (vp-breakwatch.v1)".
BODY
fi
NUMROW="| $N | w3-storage | $(date +%Y-%m-%d) | Round $N (w3-storage): the two stores the break reminder keeps are named on the storage card |"
grep -qF "| $N | w3-storage |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
python3 scripts/mkpatch.py "/tmp/module-$N-breakstores.py" "$BASE" index.html "$OLDB" "$NEWB" scripts/bundles.manifest "$TEST" "scripts/round-$N-breakstores-apply.py" "scripts/round-$N-breakstores-prep.sh" tests/round9487-stores-classified.test.cjs tests/round8269-every-reset-setting-rides-the-backup.test.cjs docs/lane-notes/w3.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files index.html $NEWB scripts/bundles.manifest $TEST scripts/round-$N-breakstores-apply.py scripts/round-$N-breakstores-prep.sh tests/round9487-stores-classified.test.cjs tests/round8269-every-reset-setting-rides-the-backup.test.cjs docs/lane-notes/w3.md rounds/NUMBERS.md"
echo "delete $OLDB"
echo "patch /tmp/module-$N-breakstores.py"
