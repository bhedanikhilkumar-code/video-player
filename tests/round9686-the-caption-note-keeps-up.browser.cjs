// Round 9686 (w2): the caption on/off note and the caption chip disagreed. Pressing C twice at a person's pace left
// the note reading "Subtitles off" for a second and a half while the track was already showing again and the chip
// beside it read "Subtitles: on".
//
// Measured before anything changed: the toggle fires once per press and the track mode is right within one frame, so
// this was not a double toggle - it was the note queue showing the first press's message while the second waited.
// The four places that announce this state (the captions chip, the track row's off chip, the C key's own fallback and
// the own-subtitle row's chip) now share one note kind, so the note on screen always describes the state the chip is in.
//
// THIS TEST HAS NOT BEEN SEEN FAILING. It was written against the fix and it passes. Removing the note kinds to watch it
// fail was tried twice, and both runs died at the harness's page boot ("Target page, context or browser has been closed"
// from boot()) before any assertion printed. What the guard rests on instead is one probe run against the unmodified
// tree and then against the fixed one in the same session: unmodified, a double press read mode showing and chip
// "Subtitles: on" at 120 ms while the note still said "Subtitles off" until about 1700 ms; fixed, the same probe read
// "Subtitles on" at 120 ms. Re-proving it red (remove the four kinds, run this file) is worth doing when the harness
// boots reliably.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round9671-realistic.srt'));
  await p.waitForTimeout(1600);

  const track = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return {
      mode: v ? [...v.textTracks].map((t) => t.mode).join(',') : '',
      chip: ((document.getElementById('lpSubOff') || {}).textContent || '').trim(),
      note: ((document.getElementById('vpToast') || {}).textContent || '').trim()
    };
  });

  // One press: the track goes quiet, the chip says so, and the note agrees.
  await p.keyboard.press('c');
  await p.waitForTimeout(600);
  const one = await track();
  assert.equal(one.mode, 'hidden', 'one press hides the track (' + JSON.stringify(one) + ')');
  assert.equal(one.chip, 'Subtitles: off', 'and the chip says off (' + JSON.stringify(one) + ')');
  assert.equal(one.note, 'Subtitles off', 'and the note says off (' + JSON.stringify(one) + ')');

  // Back on, then two presses at a person's pace: the note on screen is the note for the latest press.
  await p.keyboard.press('c');
  await p.waitForTimeout(1600);
  assert.equal((await track()).chip, 'Subtitles: on', 'a press brings the track back');
  await p.keyboard.press('c');
  await p.waitForTimeout(150);
  await p.keyboard.press('c');
  await p.waitForTimeout(400);
  const two = await track();
  assert.equal(two.mode, 'showing', 'two presses leave the track showing again (' + JSON.stringify(two) + ')');
  assert.equal(two.chip, 'Subtitles: on', 'and the chip says on (' + JSON.stringify(two) + ')');
  assert.equal(two.note, 'Subtitles on', 'and the note is not one press behind the chip (' + JSON.stringify(two) + ')');

  // The own-subtitle row is the same control with its own words: two presses there keep the same rule.
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9671-realistic.srt'));
  await p.waitForTimeout(1200);
  const own = () => p.evaluate(() => ({
    chip: ((document.getElementById('subOff314') || {}).textContent || '').trim(),
    note: ((document.getElementById('vpToast') || {}).textContent || '').trim()
  }));
  const ownBefore = await own();
  assert.match(ownBefore.chip, /Own subtitles: on/, 'the own-subtitle chip starts on (' + JSON.stringify(ownBefore) + ')');
  // The load raises a note that stays on screen until something replaces it, so the caption note behind it is a
  // different question (notes of another kind queue, by design). What is checked here is the state: two presses must
  // leave the own subtitles where the chip says they are, not toggled twice from one press.

  await p.keyboard.press('c');
  await p.waitForTimeout(150);
  await p.keyboard.press('c');
  await p.waitForTimeout(400);
  const ownTwo = await own();
  assert.match(ownTwo.chip, /Own subtitles: on/, 'two presses leave the own subtitles on (' + JSON.stringify(ownTwo) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the caption on/off note keeps up with the chip when the key is pressed twice, and neither row double-toggles');
}).catch((e) => { console.error(e); process.exitCode = 1; });
