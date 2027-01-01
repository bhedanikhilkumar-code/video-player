// Round 9684 (w2): F6 / F7 / F8 move the subtitle timing and raise a note with the new number. The notes carried no
// kind, so the note queue treated each press as a different message: tapping F7 twice showed "+0.5 s" for a second
// and a half while the readout beside it already said "+1.0 s". Round 9281 fixed this same lag for the other help
// keys by giving them a kind; these three were left behind, and the readout and the note disagreed for as long as
// the queue took.
//
// The test presses the key twice at the pace a person taps it and reads both surfaces at once: the note and the
// readout have to say the same number.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round9681-hindi.vtt'));
  await p.waitForTimeout(1500);

  const both = () => p.evaluate(() => ({
    val: ((document.getElementById('lpSubSyncVal') || {}).textContent || '').trim(),
    note: ((document.getElementById('vpToast') || {}).textContent || '').trim()
  }));

  // One press, read once it has settled: the note names the number the readout shows.
  await p.keyboard.press('F7');
  await p.waitForTimeout(1500);
  const one = await both();
  assert.equal(one.val, '+0.5 s', 'one press moves the timing half a second later (' + JSON.stringify(one) + ')');
  assert.equal(one.note, 'Subtitles: +0.5 s', 'and the note says the same (' + JSON.stringify(one) + ')');

  // Two presses at a person's pace: the note on screen is the note for the latest press, not the one before it.
  await p.keyboard.press('F7');
  await p.waitForTimeout(150);
  await p.keyboard.press('F7');
  await p.waitForTimeout(350);
  const two = await both();
  assert.equal(two.val, '+1.5 s', 'two more presses add a second in all (' + JSON.stringify(two) + ')');
  assert.equal(two.note, 'Subtitles: ' + two.val, 'the note keeps up with the readout (' + JSON.stringify(two) + ')');

  // Reset is the same key family and the same note: pressed straight after, it says zero, not the number before it.
  await p.keyboard.press('F8');
  await p.waitForTimeout(350);
  const reset = await both();
  assert.equal(reset.val, '0.0 s', 'F8 puts the timing back to zero (' + JSON.stringify(reset) + ')');
  assert.equal(reset.note, 'Subtitles: 0.0 s', 'and its note says zero too (' + JSON.stringify(reset) + ')');

  // The Shift press is five seconds, and the note names that number as well.
  await p.keyboard.down('Shift');
  await p.keyboard.press('F7');
  await p.keyboard.up('Shift');
  await p.waitForTimeout(400);
  const shifted = await both();
  assert.equal(shifted.val, '+5.0 s', 'Shift with F7 moves five seconds (' + JSON.stringify(shifted) + ')');
  assert.equal(shifted.note, 'Subtitles: +5.0 s', 'and the note names five seconds (' + JSON.stringify(shifted) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the subtitle timing note keeps up with the readout when the key is pressed twice');
}).catch((e) => { console.error(e); process.exitCode = 1; });
