// Round 9573 (w2): the "@" row - choose the speaker - measured as far as this browser allows.
//
// The lane notes said this row needed "a file with more than one audio track". That was wrong: the row moves this tab's
// sound to another OUTPUT device, so the audio tracks in the file have nothing to do with it. The real limit is the
// browser: headless Chrome here has AudioContext.setSinkId and navigator.mediaDevices, but no selectAudioOutput and no
// output devices to offer, so the sound cannot actually be moved anywhere.
//
// What this measures, and what it does not:
//   measured - the Speaker chip is on the page with a file open, "@" presses it, and the answer a person gets is the
//              honest "This tab's sound could not be moved there." rather than silence;
//   not measured - a successful move to a second device, which needs a device to move to.
const assert = require('node:assert/strict');
const path = require('node:path');

const HONEST = [
  'This tab\u2019s sound could not be moved there.',
  "This tab's sound could not be moved there.",
  "This tab's sound could not be moved there. Allow it in the browser settings.",
];

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const press = (key, shift) => p.evaluate(([k, s]) => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey: s, bubbles: true, cancelable: true }));
  }, [key, shift]);
  const toast = () => p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const clearToast = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    if (t) { t.classList.remove('show'); t.textContent = ''; }
  });

  // With no file open the key has nothing to press.
  await clearToast();
  await press('@', true);
  await p.waitForTimeout(400);
  assert.equal(await toast(), '', 'with no file open, "@" says nothing');

  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9572-25fps.mp4'));
  await p.waitForTimeout(1200);

  // The chip the row presses is on the page, and it is the speaker chip.
  const chip = await p.evaluate(() => {
    const b = document.getElementById('lpSinkBtn');
    return b ? { text: b.textContent.trim(), visible: b.offsetParent !== null, hidden: b.hidden } : null;
  });
  assert.ok(chip, 'the Speaker chip exists with a file open');
  assert.equal(chip.hidden, false, 'and it is not hidden');
  assert.ok(chip.visible, 'and it is on the page');

  // "@" presses it, and the answer is the honest one for a browser with no output device to offer.
  await clearToast();
  await press('@', true);
  await p.waitForTimeout(600);
  const said = await toast();
  assert.ok(HONEST.includes(said), '"@" presses the chip and it answers honestly, got "' + said + '"');

  // The row's own words promise exactly this much: choose the speaker, where available.
  const row = await p.evaluate(() => (document.getElementById('sc34') || {}).textContent || '');
  assert.match(row, /choose the speaker \(where available\)/, 'the sheet row still promises only "where available": ' + row);

  assert.deepEqual(errors, []);
  console.log('PASS "@" presses the speaker chip, and the answer is honest where no device can be offered');
}).catch((e) => { console.error(e); process.exitCode = 1; });
