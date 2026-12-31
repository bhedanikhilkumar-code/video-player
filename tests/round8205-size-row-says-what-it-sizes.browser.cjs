// Round 8205: the size row lit a chip and sized nothing the person could see.
//
// With an own subtitle file loaded and no video captions, tapping Small/Medium/Large in the
// "Subtitle size" row marked the chip active and changed nothing on screen - that row styles the
// video's own caption track, and an own subtitle file is painted by the row above it with its own
// size chip. The row says so now, and only in that state.
// Round 8206 widened it: the font, background and position rows below the size row are the same
// shape - measured, a font chip and a position chip each went active with the overlay unchanged - so
// the one line speaks for the whole group and sits after the last of those rows.
// Mutation check: drop the hint's own-file condition and this pin goes red at "hidden with a track
// loaded"; drop the row and it goes red in Gujarati.
const assert = require('node:assert/strict');
const path = require('node:path');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.waitForTimeout(400);
  const hint = () => p.evaluate(() => {
    const h = document.getElementById('lpSubSizeHint8205');
    return h ? { hidden: h.hidden, text: h.textContent } : { hidden: true, text: '(missing)' };
  });

  const none = await hint();
  assert.equal(none.hidden, true, 'no hint with nothing loaded: ' + JSON.stringify(none.text));

  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(900);
  const own = await hint();
  assert.equal(own.hidden, false, 'the hint shows when only an own subtitle file is loaded');
  assert.match(own.text, /style the video's own captions/, 'and says what the settings style: ' + JSON.stringify(own.text));

  // The English sentence is what T() falls back to, so check the row really is wired: Gujarati,
  // while the state that shows it is still in place.
  for (let i = 0; i < 2; i++) {
    await p.click('#langBtn');
    await p.waitForFunction(() => document.getElementById('langBtn').getAttribute('aria-busy') === 'false', null, { timeout: 8000 });
    await p.waitForTimeout(700);
  }
  assert.equal(await p.evaluate(() => document.documentElement.lang), 'gu', 'the page is in Gujarati');
  const gu = await hint();
  assert.equal(gu.hidden, false, 'the hint is still shown in Gujarati');
  assert.match(gu.text, /તમારી પોતાની સબટાઇટલ ફાઇલ પોતાનું રૂપ/, 'and it is the Gujarati row, not the English fallback: ' + JSON.stringify(gu.text));

  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'f6-sync.vtt'));
  await p.waitForTimeout(900);
  const place = await p.evaluate(() => {
    const h = document.getElementById('lpSubSizeHint8205');
    return { prev: h.previousElementSibling ? (h.previousElementSibling.id || h.previousElementSibling.className) : '' };
  });
  assert.equal(place.prev, 'lpSubBgs', 'the line sits after the last appearance row it speaks for: ' + JSON.stringify(place.prev));

  const both = await hint();
  assert.equal(both.hidden, true, 'hidden again once the video has its own captions: ' + JSON.stringify(both.text));

  assert.deepEqual(errors, []);
  console.log('PASS the size row says what it sizes when only an own subtitle file is loaded');
}).catch((e) => { console.error(e); process.exitCode = 1; });
