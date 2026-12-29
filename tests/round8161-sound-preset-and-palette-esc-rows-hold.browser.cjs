/* Round 8161 (w2): two more rows in this lane's half of the sheet.
   "? with a file open: next sound preset (Flat, Bass boost, Vocal, Treble boost)" - driven through a full cycle
   and back to the start, because a row that lists four presets promises the fourth is reachable from the third
   and the first from the fourth.
   "Esc: close the command palette, ..." - driven with the palette opened the way a person opens it, Ctrl+K, and
   then closed with Esc.
   Read off the app: the active preset chip is the one the equalizer card marks pressed, and the palette's
   presence is the overlay element itself, not a flag the test set.
   Not driven here: the other two things the Esc row promises (leave cinema mode, unlock the touch lock), each of
   which needs its own state, and the preset names' translation, which the sheet check already covers. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration); }, null, { timeout: 30000 });
  const preset = () => p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#lpEqPresets .chip')).filter((x) => x.getAttribute('aria-pressed') === 'true');
    return b.length ? b[0].textContent.trim() : null;
  });
  const palPresent = () => p.evaluate(() => { const ov = document.getElementById('vpPal'); return !!ov && getComputedStyle(ov).display !== 'none'; });

  // ? cycles the four presets and comes back to the first.
  const seen = [await preset()];
  for (let i = 0; i < 4; i++) { await p.keyboard.press('?'); await p.waitForTimeout(300); seen.push(await preset()); }
  assert.deepEqual(seen, ['Flat', 'Bass boost', 'Vocal', 'Treble boost', 'Flat'], '? walks the four presets and wraps: ' + JSON.stringify(seen));

  // Ctrl+K opens the palette, Esc closes it.
  assert.equal(await palPresent(), false, 'the palette is closed to begin with');
  await p.keyboard.press('Control+k');
  await p.waitForTimeout(500);
  assert.equal(await palPresent(), true, 'Ctrl+K opens the command palette');
  await p.keyboard.press('Escape');
  await p.waitForTimeout(500);
  assert.equal(await palPresent(), false, 'Esc closes it');
});
