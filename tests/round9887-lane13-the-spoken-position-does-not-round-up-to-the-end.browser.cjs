// Run with: node tests/round9887-lane13-the-spoken-position-does-not-round-up-to-the-end.browser.cjs
//
// Round 9887 (lane 13): the spoken position floors, so a song half a second from its end is not announced as finished.
//
// The surface's slider rounded its position to the nearest second. Measured on a two second file, seeking to 1.5 s: the
// player was at 1.5 s, and the slider told assistive technology "0:02 / 0:02" - the end - with aria-valuenow 2.
const assert = require('node:assert/strict');
const wav = require('./round799-sqrt-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(wav());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.pause(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(800);

  // half a second before the end of a two second file
  await p.evaluate(() => { document.getElementById('lpVideo').currentTime = 1.5; });
  await p.waitForTimeout(500);

  const s = await p.evaluate(() => ({
    t: document.getElementById('lpVideo').currentTime,
    now: document.getElementById('lpAudioFsBar').getAttribute('aria-valuenow'),
    text: document.getElementById('lpAudioFsBar').getAttribute('aria-valuetext'),
    max: document.getElementById('lpAudioFsBar').getAttribute('aria-valuemax')
  }));
  assert.ok(s.t >= 1.4 && s.t < 2, 'the player is half a second from the end: ' + s.t);
  assert.equal(s.now, '1', 'so the slider reports one second, not two: ' + s.now);
  assert.equal(s.text, '0:01 / 0:02', 'and says so in words: ' + s.text);
  assert.equal(s.max, '2', 'while the length still reads two seconds');

  assert.deepEqual(errors, []);
  console.log('PASS the spoken position floors, so half a second from the end is not announced as the end.');
}).catch((e) => { console.error(e); process.exitCode = 1; });
