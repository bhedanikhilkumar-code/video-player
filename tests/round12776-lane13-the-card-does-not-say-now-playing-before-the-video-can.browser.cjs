// Run with: node tests/round12776-lane13-the-card-does-not-say-now-playing-before-the-video-can.test.cjs
//
// Round 12776 (lane 13): the now-playing card is on screen from the moment a link is loaded, which is right - the queue and
// copy actions work before the video does - but its header said "Now playing" while the player was still loading, over a
// video that had not arrived and next to a button that said "Play". The header now names the state the player is
// actually in, and goes back to "Now playing" when the player is ready.
//
// The slow source is how the state is made visible: the fake player's frame is held back, so the card is on screen with
// the player not ready for as long as the test needs, and the moment the frame arrives is the moment the header changes.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');
const NOT_YET = 'Not playing yet';
const NOW = 'Now playing';

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.waitForTimeout(1200);
  await fake.install(p);
  // Registered after install, so it runs first and falls through to the fake's own handler after the delay.
  await p.route(/youtube(-nocookie)?\.com/, async (route) => { await new Promise((r) => setTimeout(r, 6000)); await route.fallback(); });

  const pill = () => p.evaluate(() => {
    const el = document.getElementById('npPillT');
    const card = document.getElementById('infoCard');
    return {
      text: el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '',
      shown: !!(card && !card.hidden && card.getBoundingClientRect().height > 0),
      playBtn: (document.getElementById('playBtn') || {}).textContent || '',
      skel: !!(document.getElementById('frameSkel') && !document.getElementById('frameSkel').hidden),
    };
  });

  await p.evaluate(() => { const i = document.querySelector('#url, #linkInput, input[type="url"]'); i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await p.waitForTimeout(1200);
  const loading = await pill();
  assert.equal(loading.shown, true, 'the card is on screen while the video loads, because its actions work then');
  assert.equal(loading.skel, true, 'and the player is still loading, which is the state the header has to name: ' + JSON.stringify(loading));
  assert.equal(loading.text, NOT_YET, 'the header names the state the player is in, not one it has not reached: ' + loading.text);
  assert.ok(/Play/.test(loading.playBtn), 'and the button beside it agrees: ' + loading.playBtn);

  await fake.waitForCommand(p, 'setVolume', 20000);
  await p.waitForTimeout(1500);
  const ready = await pill();
  assert.equal(ready.text, NOW, 'once the player is ready the header says what it has always said: ' + ready.text);
  assert.equal(ready.skel, false, 'and the loading skeleton is gone');

  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await fake.install(p);
  await p.route(/youtube(-nocookie)?\.com/, async (route) => { await new Promise((r) => setTimeout(r, 6000)); await route.fallback(); });
  await p.evaluate(() => { const i = document.querySelector('#url, #linkInput, input[type="url"]'); i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await p.waitForTimeout(1200);
  const again = await pill();
  assert.equal(again.text, NOT_YET, 'a second load starts from the same honest state, so the header is not stuck on the last video: ' + again.text);

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the now-playing header names the state the player is in, and goes back to "Now playing" when it is ready.');
});
