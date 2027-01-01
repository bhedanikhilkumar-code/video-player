// GUARD-BUDGET: 60 s - measured against a 5 s default; it plays a local file and presses the card's watched button.
// Run: node tests/round15334-the-watched-button-does-not-ask-for-a-video-that-is-playing.browser.cjs
// Round 15334 (w16): with a file playing from this device, the card's "Mark as watched" button said "Load a video first." -
// a request for a video already on screen. Round 10490 already gave that state its own words for the controls that ask
// for a saved video; this button never asked for them.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });
  await boot();
  await p.locator('#lpFile').setInputFiles([mk('a.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(600);

  const btn = await p.evaluate(() => { const e = document.getElementById('watchedBtn'); return e ? e.getBoundingClientRect().height > 0 : false; });
  assert.ok(btn, 'the watched button is on screen with a local file playing');

  await p.evaluate(() => { document.getElementById('watchedBtn').click(); });
  await p.waitForTimeout(900);
  const said = await p.evaluate(() => { const s = document.querySelector('#vpToast .vp-toast-text3391'); return s ? (s.innerText || '').trim() : ''; });
  const pressed = await p.evaluate(() => document.getElementById('watchedBtn').getAttribute('aria-pressed'));

  assert.ok(said.length > 0, 'pressing it says something, got an empty line');
  assert.ok(!/Load a video first/i.test(said), 'it does not ask for a video that is already playing, got "' + said + '"');
  assert.ok(/saved video/i.test(said), 'it names what it actually needs, got "' + said + '"');
  assert.equal(pressed, 'false', 'and the button does not claim the file is marked, got ' + pressed);

  console.log('PASS round15334: the watched button says it needs a saved video, not a video that is already playing');
});
