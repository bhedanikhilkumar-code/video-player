// Round 12586 (w16): the shared fake reports time and volume in its state but not duration, and the app reads both
// currentTime and duration from infoDelivery - so a driver could not reliably produce a finished video, and two attempts
// to measure what a finished video does (whether it leaves Watch later with the setting on) proved nothing because the
// app saw finished=false on the only call it got.
//
// The fake now keeps a duration in step with what it posts, and __fakeFinish() ends the video the way a real player does:
// time at the duration, playerState 0, then onStateChange 0, once, and only while it is playing. A driver calls
// fake.playerFrame(p).evaluate(() => window.__fakeFinish()).
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));

const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'dQw4w9WgXcQ', title: 'One' }, { id: 'aqz-KE-bpKQ', title: 'Two' }],
      favs: [], hist: [], later: [],
    }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1400);
  await fake.install(p);
  await p.evaluate(() => {
    const inp = document.querySelector('#url, #linkInput, input[type="url"]');
    inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
  await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
  assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');
  await p.waitForTimeout(1000);

  const barBefore = await p.evaluate(() => { const b = document.getElementById('upnextBar'); return !!(b && !b.hidden); });
  assert.equal(barBefore, false, 'nothing has ended yet, so no up-next bar');

  const state = await fake.playerFrame(p).evaluate(() => window.__fakeState);
  assert.ok(state && state.duration > 0, 'the fake reports a duration the app can read (' + JSON.stringify(state) + ')');

  await fake.playerFrame(p).evaluate(() => window.__fakeFinish());
  await p.waitForFunction(() => { const b = document.getElementById('upnextBar'); return !!(b && !b.hidden); }, null, { timeout: 10000 });
  const out = await p.evaluate(() => ({
    label: (document.getElementById('upnextT') || {}).textContent || '',
  }));
  assert.match(out.label, /^Next in \d+s: Two/, 'and the app treats the video as finished, offering the next one (' + JSON.stringify(out) + ')');
});
