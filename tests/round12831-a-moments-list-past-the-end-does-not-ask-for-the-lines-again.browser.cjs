// Run with: node tests/round12831-a-moments-list-past-the-end-does-not-ask-for-the-lines-again.browser.cjs
//
// Round 12831 (lane 11, the chapters). The moments paste box reads a list of times. Measured before the fix: a list whose
// times all sat past the end of the video - a 60-second video, times of 1:40 and 1:50 - said "No new times found - write
// lines like 1:23 Chorus." right beside "2 skipped: past the end of the video." The times were found and read, so the hint
// asked for the lines the person had just written. Round 12745 fixed that sentence in the chapter box; this is its twin.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const VIDEO = 'dQw4w9WgXcQ';
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.evaluate((VIDEO) => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + VIDEO; document.getElementById('loadBtn').click(); }, VIDEO);
  await p.waitForTimeout(2500);
  const frame = await fake.playerFrame(p);
  await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
  await p.waitForTimeout(600);
  await frame.evaluate(() => { window.__fakeState.duration = 60; reply({ event: 'infoDelivery', info: { currentTime: 0, duration: 60, playerState: 1, muted: false, volume: 100 } }); });
  await p.waitForTimeout(900);
  const paste = async (text) => {
    await p.evaluate((text) => { document.getElementById('markPasteText').value = text; document.getElementById('markPasteAdd').click(); }, text);
    await p.waitForTimeout(400);
    return p.evaluate(() => document.getElementById('markPasteMsg').textContent);
  };

  const past = await paste('1:40 Far\n1:50 Far2');
  assert.match(past, /No new moments were added\./, 'a list read and dropped for its times says nothing was added: ' + past);
  assert.ok(!/write lines like/.test(past), 'and does not ask for the lines it just read: ' + past);
  assert.match(past, /2 skipped: past the end of the video\./, 'the skip clause names the reason: ' + past);
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-marks.v1') || '{}'));
  assert.ok(!(stored['dQw4w9WgXcQ'] || []).some((m) => m.t > 60), 'no moment past the end of the video was stored: ' + JSON.stringify(stored));

  const near = await paste('0:20 Near');
  assert.match(near, /Added 1 moment\./, 'a moment inside the video is still added: ' + near);

  const junk = await paste('hello there');
  assert.match(junk, /write lines like 1:23 Chorus/, 'lines that did not parse still get the format hint: ' + junk);

  assert.deepEqual(errors, []);
  console.log('round12831: a moments list past the end does not ask for the lines again');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
