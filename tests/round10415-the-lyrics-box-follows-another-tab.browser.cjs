// Round 10415: lyrics written in another tab reach the lyrics box in this one.
//
// Measured on the tree before this fix: with a video open and its lyrics box empty, another tab writes lyrics for that video;
// the store holds them and the box stays empty. The next keystroke in this tab saves the empty box over them - the store was
// adopted into memory (round 467's own comment says "a change from another tab is adopted at once") but the box was never
// repainted, so the person's view and the next write disagreed with the store.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  const box = () => p.evaluate(() => ({ value: (document.getElementById('lyricsBox') || {}).value, store: localStorage.getItem('vp-lyrics.v1') || '' }));
  assert.equal((await box()).value, '', 'the box starts empty for this video');

  const other = await c.newPage();
  await other.goto(p.url());
  await other.waitForTimeout(1000);
  await other.evaluate(() => { localStorage.setItem('vp-lyrics.v1', JSON.stringify({ vid00000001: 'written in the other tab' })); });
  await p.waitForTimeout(2000);
  const after = await box();
  assert.ok(after.store.indexOf('written in the other tab') >= 0, 'the store holds the other tab lyrics: ' + JSON.stringify(after.store.slice(0, 60)));
  assert.equal(after.value, 'written in the other tab', 'this tab box shows them, so the next keystroke cannot save an empty box over them: ' + JSON.stringify(after.value));

  // and while the person is typing in the box, the box is theirs: another tab's write does not overwrite the caret
  await p.evaluate(() => { const b = document.getElementById('lyricsBox'); b.focus(); b.value = 'my own line'; });
  await other.evaluate(() => { localStorage.setItem('vp-lyrics.v1', JSON.stringify({ vid00000001: 'a third version' })); });
  await p.waitForTimeout(1800);
  const typing = await p.evaluate(() => (document.getElementById('lyricsBox') || {}).value);
  assert.equal(typing, 'my own line', 'the box does not overwrite what the person is typing: ' + JSON.stringify(typing));
  await other.close();

  assert.deepEqual(errors, []);
  console.log('PASS the lyrics box follows another tab');
}).catch(e => { console.error(e); process.exitCode = 1; });
