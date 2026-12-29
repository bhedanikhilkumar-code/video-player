// Run with: node tests/round12665-captions-come-on-while-muted-and-go-off-only-if-they-came-on.browser.cjs
//
// Round 12665 (lane 11, the settings sentences). "CC when muted" says: "Captions come on by themselves while the sound is
// muted". A pin, test-only, of the whole sentence: muting brings the captions on by itself, unmuting takes them off again -
// and captions the person turned on themselves are not taken away when the sound comes back.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => localStorage.clear());
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
  await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = document.getElementById('ccMuteBtn'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); });
  await p.waitForTimeout(400);
  const frame = await fake.playerFrame(p);
  const ccText = () => p.evaluate(() => (document.getElementById('ccBtn') || {}).textContent || '');

  await frame.evaluate(() => { window.__fakeState.muted = true; reply({ event: 'onStateChange', info: 1 }); reply({ event: 'infoDelivery', info: { currentTime: 5, duration: 100, muted: true } }); });
  await p.waitForTimeout(1500);
  assert.ok(/CC on/i.test(await ccText()), 'muting brings the captions on by itself: ' + await ccText());

  await frame.evaluate(() => { window.__fakeState.muted = false; reply({ event: 'infoDelivery', info: { currentTime: 6, duration: 100, muted: false } }); });
  await p.waitForTimeout(1500);
  assert.ok(/CC off/i.test(await ccText()), 'unmuting takes them off again: ' + await ccText());

  await p.evaluate(() => { const b = document.getElementById('ccBtn'); if (b) b.click(); });
  await p.waitForTimeout(500);
  assert.ok(/CC on/i.test(await ccText()), 'the person can turn captions on');
  await frame.evaluate(() => { window.__fakeState.muted = true; reply({ event: 'infoDelivery', info: { currentTime: 7, duration: 100, muted: true } }); });
  await p.waitForTimeout(800);
  await frame.evaluate(() => { window.__fakeState.muted = false; reply({ event: 'infoDelivery', info: { currentTime: 8, duration: 100, muted: false } }); });
  await p.waitForTimeout(1200);
  assert.ok(/CC on/i.test(await ccText()), 'and the sound coming back leaves their own captions alone: ' + await ccText());

  assert.deepEqual(errors, []);
  console.log('round12665: captions come on while muted, go off when the sound returns, and their own choice survives');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
