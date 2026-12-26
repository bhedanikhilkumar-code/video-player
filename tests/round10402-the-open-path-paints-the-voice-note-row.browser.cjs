// Round 10402: opening a video paints the voice-note row straight away, not 2.5 seconds later.
//
// Measured on a reloaded page with a memo already saved: the row kept saying "Record a voice note" with the play button
// hidden for about two seconds after the video opened, because the row was painted when it was built (no video open) and the
// next paint came from a 2.5-second interval. A person looking at the row in that window was told they had no memo. The
// interval is a net, not the paint: the open path now paints the row itself.
//
// This test opts into the harness's fake microphone (VP_TEST_MEDIA=fake) because the memo has to be recorded to exist.
process.env.VP_TEST_MEDIA = 'fake';
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  const openVideo = async () => {
    for (let i = 0; i < 4; i++) {
      await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
      await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
      await p.waitForTimeout(1300);
      if (await p.evaluate(() => { const nb = document.getElementById('noteBox'); return !!nb && !nb.disabled; })) return;
    }
    throw new Error('the queue row would not open a video');
  };
  await openVideo();
  await p.click('#vnoteRec294');
  await p.waitForTimeout(1600);
  await p.click('#vnoteRec294');
  await p.waitForTimeout(2200);
  assert.ok((await p.evaluate(() => localStorage.getItem('vp-vnotes.v1') || '')).indexOf('vid00000001') > 0, 'the memo is saved before the reload');

  // The 2500 ms net is silenced for this page, so the read measures the open paint alone. Without that the guard's red
  // depends on where the interval happens to be in its cycle when the video opens - measured once green with the call
  // removed, because the net fired inside the 600 ms window and painted the row itself.
  await p.addInitScript(() => {
    const realSetInterval = window.setInterval;
    window.setInterval = function (fn, ms) {
      if (ms === 2500 && String(fn).indexOf('paint294') >= 0) return 0;
      return realSetInterval.apply(this, arguments);
    };
  });
  // the reload is the measurement: on a fresh page nothing has painted the row with a video open yet
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  // click and read at once: 600 ms is shorter than the 2500 ms interval, so only the open path can have painted the row
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(600);
  const early = await p.evaluate(() => {
    const b = document.getElementById('vnotePlay294');
    return { hidden: b ? b.hidden : 'missing', label: b ? b.textContent.trim() : 'missing' };
  });
  assert.equal(early.hidden, false, 'the play button is shown as soon as the video opens, not 2.5 s later: ' + JSON.stringify(early.label));
  assert.ok(/\d+s\)/.test(String(early.label)), 'the open paint carries the memo its length: ' + JSON.stringify(early.label));

  assert.deepEqual(errors, []);
  console.log('PASS the voice-note row paints on open');
}).catch(e => { console.error(e); process.exitCode = 1; });
