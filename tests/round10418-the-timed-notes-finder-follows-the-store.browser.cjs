// Round 10418: the timed-notes finder recounts when the notes change, so it stops counting a store it has not read.
//
// The finder in this card ran on its own input only. Measured: search "chorus" over one timed note and the card says
// "Showing 1 of 1"; another tab adds a second note holding the word, the store holds two, and the card still says
// "Showing 1 of 1". This is the fourth finder in this seam and the last one to be asked the question rounds 10407, 10412
// and 10416 asked of the other three - which also settles the count the lane note closed at three.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-tnotes306.v1', JSON.stringify({ vid00000001: [{ t: 5, x: 'intro chorus bit' }] }));
  });
  await boot();
  await p.waitForTimeout(1400);
  await p.evaluate(() => { const c = document.getElementById('tnoteFindCard383'); if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); } });
  await p.waitForTimeout(600);
  const msg = () => p.evaluate(() => (document.getElementById('tnoteFindMsg383') || {}).textContent);
  const out = () => p.evaluate(() => (document.getElementById('tnoteFindOut383') || {}).querySelectorAll('button').length);
  await p.evaluate(() => { const q = document.getElementById('tnoteFindIn383'); q.value = 'chorus'; q.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(900);
  assert.equal(await msg(), 'Showing 1 of 1', 'the search counts the one note holding the word: ' + JSON.stringify(await msg()));

  await p.evaluate(() => {
    const v = JSON.stringify({ vid00000001: [{ t: 5, x: 'intro chorus bit' }, { t: 40, x: 'second chorus here' }] });
    localStorage.setItem('vp-tnotes306.v1', v);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-tnotes306.v1', newValue: v }));
  });
  await p.waitForTimeout(1800);
  assert.equal(await msg(), 'Showing 2 of 2', 'the finder recounts once another tab has added a note holding the word: ' + JSON.stringify(await msg()));
  assert.equal(await out(), 2, 'and the second note has a chip: ' + JSON.stringify(await out()));
  assert.equal(await p.evaluate(() => (document.getElementById('tnoteFindIn383') || {}).value), 'chorus', 'the query stays in its box');
  assert.deepEqual(errors, []);
  console.log('PASS the timed-notes finder follows the store');
}).catch(e => { console.error(e); process.exitCode = 1; });
