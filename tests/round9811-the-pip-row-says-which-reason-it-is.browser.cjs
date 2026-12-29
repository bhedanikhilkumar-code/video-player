// Round 9811 (worker 5): the picture-in-picture row answers with the reason it is hidden, not the generic line.
//
// The chip is hidden in two different states and the finder row for it said "This one shows up only when it can be used."
// either way. Measured at 390x900 with an audio file open: the chip has no box and the row said the generic line, which
// leaves a person hunting for a video they have already opened. Now it names the reason it can see.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p }) => {
  const fixture = require('./round590-opening.test.cjs');
  await p.locator('#lpFile').setInputFiles({ name: 'Owned steps.wav', mimeType: 'audio/wav', buffer: fixture() });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.waitForTimeout(600);

  const chip = await p.evaluate(() => { const b = document.getElementById('lpPip'); return b ? { hidden: !!b.hidden, box: b.getClientRects().length, pip: !!document.pictureInPictureEnabled } : null; });
  assert.ok(chip, 'premise: the picture-in-picture chip is on the page');
  assert.equal(chip.box, 0, 'premise: with an audio file open the chip has no box (' + JSON.stringify(chip) + ')');

  await p.keyboard.press('Control+KeyK');
  await p.waitForFunction(() => { const d = document.getElementById('vpPal'); return d && (d.open === true || d.hasAttribute('open')); }, null, { timeout: 15000 });
  await p.waitForTimeout(250);
  await p.type('#vpPalIn', 'picture in picture', { delay: 6 });
  await p.waitForTimeout(350);
  const row = await p.evaluate(() => { const r = document.querySelector('#vpPalList .vp-pal-item'); return r ? r.getAttribute('data-key') : null; });
  assert.equal(row, 'feat:#lpPip', 'premise: the query shows the picture-in-picture row (' + row + ')');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(500);
  const note = await p.evaluate(() => { const t = document.getElementById('vpToast'); return t && t.classList.contains('show') ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; });
  assert.ok(note, 'picking the row says something (' + JSON.stringify(note) + ')');
  assert.notEqual(note, 'This one shows up only when it can be used.', 'and it is not the generic line any more');
  assert.match(note, /picture/i, 'it names the picture it is missing (said: ' + note + ')');
  console.log('ok: the picture-in-picture row says "' + note + '" when the open file is audio only');
});
