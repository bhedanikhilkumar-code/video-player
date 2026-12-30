/* Round 8164 (w2): the row that says "?: show or hide this list (with no video open)" is a row with a state
   condition in its own words, and the state it names is the one nobody had driven - the sheet opened from a
   page with no video in it. Driving it also settles the other half of the sentence: with a video open the same
   key is the sound preset, so the list must not open.
   Read off the app: the overlay element the key creates, not a flag the test set, and the pressed preset chip
   for the other half.
   Not covered here: the sheet's own search box and the "your own keys" line it appends, which are other
   rounds' subjects. */
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const overlay = () => p.evaluate(() => !!document.getElementById('scHelpOverlay'));

  assert.equal(await overlay(), false, 'no list is open to begin with');
  await p.keyboard.press('?');
  await p.waitForTimeout(500);
  assert.equal(await overlay(), true, '? opens the list when no video is open');
  await p.keyboard.press('?');
  await p.waitForTimeout(500);
  assert.equal(await overlay(), false, 'and ? closes it again, so the key shows and hides as the row says');

  // With a video open the same key is the sound preset, and the list must stay shut.
  await pick([files[0]]);
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && isFinite(v.duration); }, null, { timeout: 30000 });
  const preset = () => p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#lpEqPresets .chip')).filter((x) => x.getAttribute('aria-pressed') === 'true');
    return b.length ? b[0].textContent.trim() : null;
  });
  const p0 = await preset();
  await p.keyboard.press('?');
  await p.waitForTimeout(500);
  assert.equal(await overlay(), false, 'with a video open the list does not open: the row says so');
  assert.notEqual(await preset(), p0, 'and the key moves the sound preset instead: ' + p0 + ' -> ' + (await preset()));
});
