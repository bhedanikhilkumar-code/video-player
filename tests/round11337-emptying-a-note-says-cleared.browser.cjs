// Round 11337: emptying a note by hand says the note was cleared, not that it was saved.
//
// Measured: a video with the note "a real note"; replace the box with spaces and leave it, and the store drops the note while
// the card's own status line says "Note saved". The note was not saved - it was removed - and the card has the word for that
// already, the same "Note cleared" the Clear note chip says.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'vid00000001', title: 'vid one' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ vid00000001: 'a real note' }));
  });
  await boot();
  await p.waitForTimeout(1400);
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const o = document.querySelector('#queueList .lib-open'); if (o) o.click(); });
  await p.waitForTimeout(1600);
  const status = () => p.evaluate(() => (document.getElementById('noteStatus') || {}).textContent || '');
  const store = () => p.evaluate(() => localStorage.getItem('vp-notes.v1') || '');
  assert.equal(await p.evaluate(() => (document.getElementById('noteBox') || {}).value), 'a real note', 'the note is in the box');

  await p.evaluate(() => { const b = document.getElementById('noteBox'); b.focus(); b.value = '   '; b.dispatchEvent(new Event('input')); b.blur(); });
  await p.waitForTimeout(1700);
  assert.equal(await store(), '{}', 'the store no longer holds the note: ' + JSON.stringify(await store()));
  const said = await status();
  assert.ok(/cleared/.test(said), 'the card says the note was cleared: ' + JSON.stringify(said));
  assert.ok(!/saved/i.test(said), 'and does not claim it was saved: ' + JSON.stringify(said));
  assert.deepEqual(errors, []);
  console.log('PASS emptying a note says it was cleared');
}).catch(e => { console.error(e); process.exitCode = 1; });
