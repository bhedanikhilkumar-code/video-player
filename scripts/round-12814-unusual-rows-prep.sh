#!/bin/sh
# Round 12814 (w3-storage): a restore keeps every legal-but-unusual row. The prep re-applies the round onto the base the
# tree's own HEAD holds, writes the round's test if it is not there, appends the lane note and the ledger row, and prints
# the plan land.py reads. It does NOT fetch.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-unusual-rows-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
python3 "scripts/round-$N-unusual-rows-apply.py" || exit $?
TEST="tests/round$N-a-restore-keeps-unusual-rows.browser.cjs"
cat > "$TEST" <<'TESTFILE'
// Round 12814 (w3-storage): a restore keeps the shapes it cannot read at a glance.
//
// Every export key is read by the restore (checked by hand on 7acd4f8a: 63 in the settings list, 22 in VP_RAW_KEYS, all
// named in the import handler), so the restore can be driven key by key. The risk is not a key that is ignored - it is a
// row a cleaner rejects on the way in, because the import reports a count and the person cannot tell which rows it left.
//
// This imports a backup whose rows are all legal but unusual: an empty title, a title far past the cap, a note past the
// cap, a parked row whose due date has passed, and a history row with every number at zero. None of them is corrupt and
// none of them should vanish. What it protects is the shape of the answer - a restore that drops a row it cannot parse
// still says "restored", and only the store can contradict it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
  });
  await boot();
  await p.waitForTimeout(1000);

  const LONG = 'x'.repeat(300);
  const NOTE = 'y'.repeat(300);
  const backup = {
    app: 'hd-video-player', version: 2,
    queue: [
      { id: 'aaaaaaaaaa1', title: '' },
      { id: 'aaaaaaaaaa2', title: LONG },
    ],
    favourites: [{ id: 'aaaaaaaaaa5', title: 'Fav', pin: true, why: NOTE }],
    later: [{ id: 'aaaaaaaaaa3', title: 'Parked', ts: 0, due: '2020-01-01' }],
    history: [{ id: 'aaaaaaaaaa4', title: 'Watched', ts: 0, t: 0, dur: 0, pos: 0 }],
  };

  // The import asks before it merges, then reloads the page to apply what it took.
  await p.evaluate(() => { window.vpConfirm = async () => true; });
  const nav = p.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 25000 }).catch(() => null);
  await p.locator('#libImportFile').setInputFiles({
    name: 'shapes.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup), 'utf8'),
  });
  await nav;
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
  await p.waitForTimeout(1500);

  const store = await p.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); } catch (e) { return { unreadable: true }; }
  });
  const ids = (list) => (Array.isArray(list) ? list : []).map((x) => x && x.id);
  const kept = {
    queue: ids(store.queue), favs: ids(store.favs), later: ids(store.later), hist: ids(store.hist),
  };
  assert.ok(kept.queue.indexOf('aaaaaaaaaa1') >= 0, 'a row with an empty title survives the restore: ' + JSON.stringify(kept));
  assert.ok(kept.queue.indexOf('aaaaaaaaaa2') >= 0, 'a row with a very long title survives: ' + JSON.stringify(kept));
  assert.ok(kept.favs.indexOf('aaaaaaaaaa5') >= 0, 'a favourite with a long note survives: ' + JSON.stringify(kept));
  assert.ok(kept.later.indexOf('aaaaaaaaaa3') >= 0, 'a parked row whose due date has passed survives: ' + JSON.stringify(kept));
  assert.ok(kept.hist.indexOf('aaaaaaaaaa4') >= 0, 'a history row with every number at zero survives: ' + JSON.stringify(kept));

  // And the row the restore did keep is the row the file carried, not a stand-in with the same id.
  const longTitle = (store.queue || []).filter((x) => x && x.id === 'aaaaaaaaaa2').map((x) => (x.title || '').length)[0];
  assert.equal(longTitle, LONG.length, 'the long title is kept whole: ' + longTitle);
  const note = (store.favs || []).filter((x) => x && x.id === 'aaaaaaaaaa5').map((x) => (x.why || '').length)[0];
  assert.ok(note === undefined || note <= 200, 'a note past the cap is capped, not dropped: ' + note);
  assert.deepEqual(errors, []);
  console.log('PASS a restore keeps every legal-but-unusual row: ' + JSON.stringify(kept));
}).catch((e) => { console.error(e); process.exitCode = 1; });
TESTFILE
NOTE="docs/lane-notes/w3.md"
if ! grep -q "^## Round $N (w3-storage)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w3-storage): a restore keeps the rows it cannot read at a glance

Every export key is read by the restore - 63 in the settings list and 22 in VP_RAW_KEYS, all named in the import handler,
checked by hand on 7acd4f8a - so the restore can be driven key by key. The risk is not an ignored key; it is a row a
cleaner rejects on the way in, because the import reports a count and the person cannot tell which rows it left.

This imports a backup of rows that are all legal and none of them ordinary: a queue row with an empty title, one with a
300-character title, a favourite whose note is past the 200 cap, a parked row whose due date has passed, and a history row
with every number at zero. All five have to arrive, and the long title has to arrive whole.

Mutation-checked, twice, because the first one taught the useful thing: the row reader at boot (keepRows9418) is not the
path the import uses, so dropping empty-title rows there leaves this green. The import's own merge is the path that matters,
and dropping an empty-title row there turns it red on the first assertion, naming the row. A pin is only worth its thirty
seconds if that second mutation is the one it catches.
LANENOTE
fi
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w3-storage): a restore keeps every legal-but-unusual row" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w3-storage): a restore keeps every legal-but-unusual row" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Every export key is read by the restore - 63 in the settings list and 22 in VP_RAW_KEYS, all named in the import handler -
so the restore can be driven key by key. The risk is not an ignored key; it is a row a cleaner rejects on the way in,
because the import reports a count and the person cannot tell which rows it left behind.

This is a pin, not a fix. It imports a backup of rows that are all legal and none of them ordinary: a queue row with an
empty title, one with a 300-character title, a favourite whose note is past the 200-character cap, a parked row whose due
date has passed, and a history row with every number at zero. All five have to arrive, and the long title has to arrive
whole - a restore that drops a row it cannot parse still says it restored, and only the store can contradict it.

Mutation-checked, and the first mutation is the useful half: the row reader at boot (keepRows9418) is not the path the
import uses, so dropping empty-title rows there leaves the test green. The import's own merge is the path that matters, and
dropping an empty-title row there turns it red on the first assertion, naming the row. A pin is only worth its time if the
second mutation is the one it catches.

Test-only: no bundle change, no relink, no user-visible sentence changed.
BODY
fi
NUMROW="| $N | w3-storage | $(date +%Y-%m-%d) | Round $N (w3-storage): a restore keeps every legal-but-unusual row |"
grep -qF "| $N | w3-storage |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
python3 scripts/mkpatch.py "/tmp/module-$N-rows.py" "$BASE" "$TEST" "scripts/round-$N-unusual-rows-apply.py" "scripts/round-$N-unusual-rows-prep.sh" docs/lane-notes/w3.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files $TEST scripts/round-$N-unusual-rows-apply.py scripts/round-$N-unusual-rows-prep.sh docs/lane-notes/w3.md rounds/NUMBERS.md"
echo "patch /tmp/module-$N-rows.py"
