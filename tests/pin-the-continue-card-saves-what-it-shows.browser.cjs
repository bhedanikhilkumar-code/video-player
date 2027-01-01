/* Pin (w19): "Save as text file" on the continue card writes the rows the card is showing.

   The card's own chips (round15011 names the filter in them, round16493 answers a swallowed download, round9100 makes
   them findable by their words) are guarded, but the file itself was not: what a person gets when they save the list
   they are looking at. The writer builds "<n>. <title> (left at <m:ss>)\nhttps://youtu.be/<id>" per row, joins with a
   blank line and ends with a newline, and it skips a row that is finished or has not been watched far enough
   (continueEligible266: done !== true, t >= 10, dur > 0, t < dur - 5 unless the finish-at preference moves the end).

   So this seeds a library whose history holds two eligible rows and one finished row, presses the chip, and reads the
   file: two rows, the finished one absent, each row's time the position the store holds.

   What this cannot see: the filter chips narrowing the list (contVisible), which round15011 already covers, and a save
   the browser swallows (round16493). */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [
        { id: 'dQw4w9WgXcQ', title: 'One', t: 42, dur: 300 },
        { id: '9bZkp7q19f0', title: 'Two', t: 95, dur: 240 },
        { id: 'kJQP7kiw5Fk', title: 'Finished one', t: 235, dur: 240, done: true }
      ]
    }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 45000 });

  const chip = p.locator('#contTxtBtn');
  assert.equal(await chip.isVisible(), true, 'premise: the continue card must offer its save chip');
  const dlP = p.waitForEvent('download', { timeout: 20000 });
  await chip.click();
  const dl = await dlP;
  const text = require('node:fs').readFileSync(await dl.path(), 'utf8');

  assert.equal(dl.suggestedFilename(), 'video-player-continue.txt', 'the chip must name its file video-player-continue.txt, it was "' + dl.suggestedFilename() + '"');
  const rows = text.split('\n').filter((l) => /^\d+\. /.test(l));
  const urls = text.split('\n').filter((l) => /^https?:\/\//.test(l));
  assert.equal(rows.length, 2, 'only the two unfinished rows belong in the file, it held ' + rows.length + ': ' + JSON.stringify(text));
  assert.equal(urls.length, 2, 'each row must carry its own link, the file held ' + urls.length + ': ' + JSON.stringify(text));
  assert.match(rows[0], /^\d+\. One \(left at 0:42\)$/, 'the first row must name the video and the position the store holds, it read "' + rows[0] + '"');
  assert.match(rows[1], /^\d+\. Two \(left at 1:35\)$/, 'the second row must name the video and the position the store holds, it read "' + rows[1] + '"');
  assert.ok(!/Finished one/.test(text), 'a finished video must not be offered back as something to continue: ' + JSON.stringify(text));
  assert.ok(urls.indexOf('https://youtu.be/dQw4w9WgXcQ') >= 0 && urls.indexOf('https://youtu.be/9bZkp7q19f0') >= 0, 'both links must be the stored ids, they were ' + JSON.stringify(urls));
  assert.equal(text.slice(-1), '\n', 'the file must end with a newline, it ended with ' + JSON.stringify(text.slice(-3)));

  const said = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').trim());
  assert.equal(said, 'Started the text file download. If no file appears, use Copy list - it copies the same list to your clipboard.',
    'the app must say what it did and where the fallback is, it said "' + said + '"');
  assert.equal(await p.evaluate(() => ((document.getElementById('libError') || {}).textContent || '').trim()), '', 'the card must not also raise an error');

  assert.deepEqual(errors, []);
  console.log('PASS the continue save writes the unfinished rows with their positions and links');
});
