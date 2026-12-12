// Round 9153: two rows in the shortcut list never answered the key they name.
//
// The list answers a key press with a brief light on the matching key cap (round 183). The map that
// decides which cap lights is a second writer of the sheet's content, so a row added without it names
// a key that lights nothing - rounds 5538, 6056, 212 and 6125 were all this. Two rows were still
// missing: S, which is named in sc11 (save a moment, link open) and sc60 (shuffle the picked files,
// file open) but lit only sc11, and Esc (sc58), which was in no entry at all.
//
// The pin drives the key and reads the cap, rather than comparing the two lists: a test that compares
// them agrees with whichever list it reads second.
// Mutation check: put "s":[11,0] back and drop "escape" and both halves go red.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const lit = (rowId, capIndex) => p.evaluate(({ rowId, capIndex }) => {
    const row = document.querySelector('#scBox [id="' + rowId + '"]');
    if (!row) return 'no-row';
    const cap = row.querySelectorAll('b')[capIndex];
    if (!cap) return 'no-cap';
    return cap.classList.contains('key-echo') ? 'lit' : 'dark';
  }, { rowId, capIndex });

  const press = async (key) => {
    await p.evaluate(() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await p.keyboard.press(key);
    await p.waitForTimeout(120);
  };
  const clear = () => p.waitForTimeout(800);

  await press('s');
  assert.equal(await lit('sc11', 0), 'lit', 'S lights the row that saves a moment');
  assert.equal(await lit('sc60', 0), 'lit', 'and the row that shuffles the picked files - a key holds every row that names it');
  await clear();

  await press('Escape');
  assert.equal(await lit('sc58', 0), 'lit', 'Esc lights its own row');
  await clear();

  // a key with one row still lights just that one, so the fix did not smear the light
  await press('j');
  assert.equal(await lit('sc3', 0), 'lit', 'J still lights the row it names');
  assert.equal(await lit('sc60', 0), 'dark', 'and does not light a row it does not name');

  assert.deepEqual(errors, []);
  console.log('PASS every row in the shortcut list lights its own key cap, including the two that were missing');
}).catch((e) => { console.error(e); process.exitCode = 1; });
