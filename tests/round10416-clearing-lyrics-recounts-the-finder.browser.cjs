// Round 10416: Clear lyrics recounts the finder, so the card stops claiming a match over nothing.
//
// Round 10409 made the lyrics finder recount when the box changed; Clear lyrics empties the box and the store without firing
// an input event, so the finder kept "1 of 1 matches" over lyrics that were gone - the fix travelled to the box's input and not
// to the card's other writers. The save is wrapped the way the notes finder has been since round 224, so every writer recounts.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ vid00000001: 'first line\nchorus line' }));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1400);
  const msg = () => p.evaluate(() => (document.getElementById('lyrFindMsg') || {}).textContent);
  await p.evaluate(() => { const q = document.getElementById('lyrFindQ'); q.value = 'chorus'; q.dispatchEvent(new Event('input')); });
  await p.waitForTimeout(700);
  assert.ok(/1 of 1/.test(await msg()), 'the search finds the line: ' + JSON.stringify(await msg()));

  await p.evaluate(() => { const b = document.getElementById('lyricsClearBtn'); if (b) b.click(); });
  await p.waitForTimeout(1600);
  const store = await p.evaluate(() => localStorage.getItem('vp-lyrics.v1') || '');
  const box = await p.evaluate(() => (document.getElementById('lyricsBox') || {}).value);
  assert.ok(store.indexOf('chorus') < 0, 'the store no longer holds the lyrics: ' + JSON.stringify(store));
  assert.equal(box, '', 'the box is empty after Clear lyrics: ' + JSON.stringify(box));
  const after = await msg();
  assert.ok(!/of 1 matches|of \d+ matches/.test(after) || /No match/.test(after), 'the finder stops claiming a match once Clear lyrics has emptied them: ' + JSON.stringify(after));

  assert.deepEqual(errors, []);
  console.log('PASS clearing lyrics recounts the finder');
}).catch(e => { console.error(e); process.exitCode = 1; });
