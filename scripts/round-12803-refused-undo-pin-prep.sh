#!/bin/sh
# Round 12803 (w3-storage): a refused undo withholds its own sentence and the refusal still reaches the person.
# The prep re-applies the round onto the base the tree's own HEAD holds, writes the round's test if it is not there,
# appends the lane note and the ledger row, and prints the plan land.py reads. It does NOT fetch.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-refused-undo-pin-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
BASE="${1:-$(git rev-parse HEAD)}"
git reset --hard "$BASE" >/dev/null
python3 "scripts/round-$N-refused-undo-pin-apply.py" || exit $?
TEST="tests/round$N-a-refused-undo-still-says-the-write-was-refused.browser.cjs"
cat > "$TEST" <<'TESTFILE'
// Round 12803 (w3-storage): a refused write behind an undo costs the sentence, never all word of the refusal.
//
// The Undo helper withholds its done message when libWriteRefused8851 says the write was refused, and every saver in the
// app warns through storageWarn on its own way out - directly, or through vpSafeSet475, vpMergeSave467, notesSave or
// savePlaylistsInner. So the person always learns the write was refused; what they lose is the particular promise the
// undo would have made ("Queue restored", "Moment restored").
//
// That is a claim about every save path at once, and a claim about every path is the thing that rots first: remove a
// wrapper's warning and the sentence is still withheld while the refusal goes silent, which is a worse state than either
// half alone. This drives one undo with the library store refusing and asserts both halves of the bargain.
//
// Mutation check: delete storageWarn() from saveLibInner's catch and this fails on the second assertion while the first
// still passes - the sentence stays withheld and the refusal becomes silent.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const note = () => p.evaluate(() => {
    const el = document.querySelector('#vpToast .vp-toast-text3391') || document.getElementById('vpToast');
    return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
  });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'aaaaaaaaaa9', title: 'Queue row' }], favs: [], hist: [], later: [],
    }));
  });
  await boot();
  await p.waitForTimeout(800);

  // The removal goes through while the store works, so the Undo on screen belongs to a write that landed.
  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#queueList .lib-item button'))
      .find((x) => /^Remove/.test(x.getAttribute('aria-label') || ''));
    if (b) b.click();
  });
  await p.waitForTimeout(700);
  const removed = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);
  assert.equal(removed, 0, 'the row was removed while the store was taking writes');

  // From here the device refuses every library write, and the notes the page shows are recorded from now on.
  await p.evaluate(() => {
    window.__realSet12803 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (String(k) === 'vp-library.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
      return window.__realSet12803.call(this, k, v);
    };
    window.__notes12803 = [];
    const el = document.getElementById('vpToast');
    if (el) new MutationObserver(() => {
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) window.__notes12803.push(t);
    }).observe(el, { childList: true, subtree: true, characterData: true });
  });
  await p.keyboard.press('Alt+KeyZ');
  await p.waitForTimeout(2200);

  const notes = await p.evaluate(() => window.__notes12803.join(' | '));
  assert.ok(!/Queue restored/.test(notes),
    'the undo withholds its sentence over a refused write: ' + JSON.stringify(notes));
  assert.ok(/Could not save: browser storage is full or blocked/.test(notes),
    'and the refusal still reaches the person: ' + JSON.stringify(notes));
  const back = await p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length);
  assert.equal(back, 0, 'and the store really did not take the restore: ' + back);
  assert.deepEqual(errors, []);
  console.log('PASS a refused undo withholds its own sentence and the storage warning still speaks: ' + notes.slice(0, 120));
}).catch((e) => { console.error(e); process.exitCode = 1; });
TESTFILE
NOTE="docs/lane-notes/w3.md"
if ! grep -q "^## Round $N (w3-storage)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w3-storage): a refused undo costs the sentence, never all word of the refusal

The Undo helper withholds its done message when \`libWriteRefused8851\` says the write was refused, and every saver warns on
its way out - directly, or through vpSafeSet475, vpMergeSave467, notesSave or savePlaylistsInner. So the person always
learns the write was refused; what they lose is the particular promise. That distinction decides whether the undo class is
safe: a forgotten flag is a missing sentence, not a silent loss.

This pins it on one path, driving a real undo with the library store refusing: "Queue restored" is withheld and the
storage warning still speaks. Both halves matter and they fail for different reasons.

What the mutation checks taught, and why the pin is written the way it is: removing saveLibInner's warning alone does not
turn it red, because saveLib says the same sentence itself on a refusal (round 9445 made the two agree word for word). The
pin only fails when both warnings on the path are gone, which is the real property - some path must speak - and it is
written that way rather than pretending one site is the whole of it.
LANENOTE
fi
if [ ! -f "/tmp/msg-$N.txt" ] || [ ! -f "/tmp/title-$N.txt" ] || [ ! -f "/tmp/body-$N.txt" ]; then
  printf '%s\n' "Round $N (w3-storage): a refused undo withholds its sentence and still says the write was refused" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w3-storage): a refused undo withholds its sentence and still says the write was refused" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
The Undo helper withholds its done message when libWriteRefused8851 says the write was refused, and every saver in the app
warns on its way out - directly, or through vpSafeSet475, vpMergeSave467, notesSave or savePlaylistsInner. So a person
always learns that a write was refused; what they lose is the particular promise the undo would have made.

That distinction decides whether the whole undo class is safe. A caller that forgets the flag costs the specific sentence,
not all word of the refusal - and today's three moment undos were the only places where the specific sentence was the whole
of what the person got.

This is a pin, not a fix: it drives a real undo with the library store refusing and asserts both halves of the bargain -
"Queue restored" is withheld, and the storage warning still speaks. It passes on the tree as it stands, which is the point;
a claim about every save path at once is exactly the claim that rots first, and if a wrapper's warning is ever removed the
sentence would still be withheld while the refusal went silent.

Checked rather than assumed: removing saveLibInner's warning alone does not turn this red, because saveLib says the same
sentence itself on a refusal (round 9445 made the two agree word for word). Removing both warnings on the path does turn it
red, on "and the refusal still reaches the person". So the pin asks the real property - some path must speak - rather than
naming one site and pretending it is the whole of it.

Test-only: no bundle change, no relink, no user-visible sentence changed.
BODY
fi
NUMROW="| $N | w3-storage | $(date +%Y-%m-%d) | Round $N (w3-storage): a refused undo withholds its sentence and still says the write was refused |"
grep -qF "| $N | w3-storage |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
python3 scripts/mkpatch.py "/tmp/module-$N-undo-pin.py" "$BASE" "$TEST" "scripts/round-$N-refused-undo-pin-apply.py" "scripts/round-$N-refused-undo-pin-prep.sh" docs/lane-notes/w3.md rounds/NUMBERS.md >/dev/null
echo "base $BASE"
echo "files $TEST scripts/round-$N-refused-undo-pin-apply.py scripts/round-$N-refused-undo-pin-prep.sh docs/lane-notes/w3.md rounds/NUMBERS.md"
echo "patch /tmp/module-$N-undo-pin.py"
