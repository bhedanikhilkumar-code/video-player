/* Pin (w19): "Save as text file" on Watch later writes the list the card shows.

   The Watch later surface had no guard at all - not its chip, not its file name, not the rows (a grep for the chip's id
   and for "video-player-watch-later.txt" over tests/ found nothing). The writer builds "<n>. <title>\nhttps://youtu.be/<id>"
   per row, joins with a blank line, ends with a newline, and says "Watch later saved as a text file".

   Round 7366 and 5643 made the file follow the card's filtered view rather than the raw store, so a filter that hides
   every row says "Nothing to save - the filters hide every video in Watch later." instead of downloading an empty file.
   This pins the unfiltered branch: three rows in, three rows out, in the card's order.

   What this cannot see: the narrowed branch's "{n} of {m} videos - your search and filters narrow the file." sentence,
   which needs the library search driven; and the two empty-store sentences. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], hist: [],
      later: [
        { id: 'dQw4w9WgXcQ', title: 'First one' },
        { id: '9bZkp7q19f0', title: 'Second one' },
        { id: 'kJQP7kiw5Fk', title: 'Third one' }
      ]
    }));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 45000 });
  if (await p.locator('#library').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#library .sec-toggle').click();
  await p.waitForTimeout(400);

  const chip = p.locator('#laterTxtBtn');
  assert.equal(await chip.count(), 1, 'premise: Watch later must offer its save chip');
  const dlP = p.waitForEvent('download', { timeout: 20000 });
  await chip.click();
  const dl = await dlP;
  const text = require('node:fs').readFileSync(await dl.path(), 'utf8');

  assert.equal(dl.suggestedFilename(), 'video-player-watch-later.txt', 'the chip must name its file video-player-watch-later.txt, it was "' + dl.suggestedFilename() + '"');
  const rows = text.split('\n').filter((l) => /^\d+\. /.test(l));
  const urls = text.split('\n').filter((l) => /^https?:\/\//.test(l));
  assert.equal(rows.length, 3, 'one row per saved video, the file held ' + rows.length + ': ' + JSON.stringify(text));
  assert.deepEqual(rows, ['1. First one', '2. Second one', '3. Third one'], 'the rows must be the card\'s list in its order, they were ' + JSON.stringify(rows));
  assert.deepEqual(urls, ['https://youtu.be/dQw4w9WgXcQ', 'https://youtu.be/9bZkp7q19f0', 'https://youtu.be/kJQP7kiw5Fk'], 'each row must carry its own link, they were ' + JSON.stringify(urls));
  assert.equal(text.slice(-1), '\n', 'the file must end with a newline, it ended with ' + JSON.stringify(text.slice(-3)));

  const said = await p.evaluate(() => ((document.getElementById('vpToast') || {}).textContent || '').trim());
  assert.equal(said, 'Watch later saved as a text file', 'the app must say what it saved, it said "' + said + '"');

  assert.deepEqual(errors, []);
  console.log('PASS Watch later saves the rows the card shows, with their links');
});
