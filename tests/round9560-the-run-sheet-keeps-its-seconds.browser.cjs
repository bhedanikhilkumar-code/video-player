// Round 9560 (w2): the run sheet's start times keep the seconds its own arithmetic produces.
//
// Measured on main: a session of 3:20 videos starting at 10:00 read 10:00, then 10:03 for the second row - the 3:20
// of the first row floored to three minutes, so every row was early by the seconds above it and the error grew down
// the list. The card prints its own arithmetic now: 10:03:20 when there are seconds, 10:03 when there are none.
const assert = require('node:assert/strict');
const { stubYouTube } = require('./youtube-stub-9332.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
  await stubYouTube(p, { duration: 200, currentTime: 0, videoId: 'dQw4w9WgXcQ', title: 'Stub' });
  await p.waitForTimeout(1800);
  // one queued video whose length is known (3:20) and one whose length is not
  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('queueBtn').click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=zzzzzzzzzzz'; document.getElementById('queueBtn').click(); });
  await p.waitForTimeout(500);
  await p.evaluate(() => {
    const c = document.getElementById('sessionSheet'); if (c) c.open = true;
    const s = document.getElementById('sheetStart'); if (s) { s.value = '10:00'; s.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  await p.waitForTimeout(800);

  const rows = () => p.evaluate(() => [].map.call(document.querySelectorAll('#sheetRows li'), (li) => (li.textContent || '').replace(/\s+/g, ' ').trim()));

  const first = await rows();
  assert.equal(first.length, 2, 'the queue has two rows: ' + JSON.stringify(first));
  assert.match(first[0], /10:00 · 3:20/, 'the first row starts at the chosen time and names its length: ' + first[0]);
  assert.match(first[1], /10:03:20 ·/, 'the second row starts 3:20 later, not 10:03: ' + first[1]);
  assert.match(first[1], /Unknown length/, 'and an unknown length is still named as unknown: ' + first[1]);

  // A start on a whole minute keeps the short form.
  await p.evaluate(() => { const s = document.getElementById('sheetStart'); s.value = '10:00'; s.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.waitForTimeout(400);
  assert.match((await rows())[0], /10:00 · 3:20/, 'a whole-minute start still reads 10:00: ' + (await rows())[0]);

  assert.deepEqual(errors, []);
  console.log('PASS the run sheet keeps the seconds its arithmetic produces');
}).catch((e) => { console.error(e); process.exitCode = 1; });
