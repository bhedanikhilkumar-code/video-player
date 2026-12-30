// Round 16424 (lane w27): removing a waiting download still says what is waiting.
//
// The download queue's own x removed the row and then rebuilt the card's line from the finished/failed counts alone, so
// a queue that still held a waiting row fell back to the card's opening sentence about YouTube links. Measured on the
// base: two rows restored ("2 queued downloads came back and are waiting. Tap Start downloads."), one removed - one row
// still waiting - and the line read "YouTube links can't be downloaded - play them in the player above...".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const body = (u) => ({ kind: 'video', url: u, codec: '', quality: '' });
  const seed = async (n) => {
    await p.evaluate(({ rows }) => {
      localStorage.setItem('vp-dl-queue.v1', JSON.stringify(rows));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    }, { rows: Array.from({ length: n }, (_, i) => ({ body: body('https://example.com/v' + (i + 1) + '.mp4'), title: 'V' + (i + 1) })) });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
  };
  const line = () => p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
  const rows = () => p.evaluate(() => document.getElementById('dlQ').children.length);
  const stored = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-dl-queue.v1') || '[]')).length);
  const removeOne = () => p.evaluate(async () => {
    const row = document.getElementById('dlQ').children[0];
    const b = row && Array.prototype.slice.call(row.querySelectorAll('button')).filter((x) => /Remove from queue/i.test(x.getAttribute('aria-label') || ''))[0];
    if (!b) return false;
    b.scrollIntoView({ block: 'center' }); b.click();
    await new Promise((r) => setTimeout(r, 500));
    return true;
  });

  // A. one of two waiting rows removed: the card still says one is waiting, and does not fall back to the opening line.
  await seed(2);
  const start = await line();
  assert.match(start, /2 queued downloads came back and are waiting/i, 'A: the card starts by naming the two waiting rows: ' + start);
  assert.ok(await removeOne(), 'A: the row has a remove chip');
  const a = await line();
  assert.match(a, /1 queued download came back and is waiting/i, 'A: the card names the row that is still waiting: ' + a);
  assert.doesNotMatch(a, /YouTube links can't be downloaded/i, 'A: the card does not answer with its opening line over a waiting row: ' + a);
  assert.equal(await rows(), 1, 'A: one row is left on screen');
  assert.equal(await stored(), 1, 'A: one row is left in the store');

  // B. the last waiting row removed: nothing is waiting, so the card goes back to its own empty sentence.
  assert.ok(await removeOne(), 'B: the last row has a remove chip');
  const b = await line();
  assert.match(b, /YouTube links can't be downloaded/i, 'B: with nothing left the card says its opening line again: ' + b);
  assert.equal(await rows(), 0, 'B: no row is left on screen');
  assert.equal(await stored(), 0, 'B: no row is left in the store');

  console.log('PASS removing a waiting download leaves the card saying what is still waiting');
});
