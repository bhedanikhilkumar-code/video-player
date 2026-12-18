// Round 9320: the paste-a-list panel reads the write it depends on.
//
// With the device store full, saveLib() refused the queue write and the app's storage warning spoke - and the panel's
// own line still said "Added 1 to the queue." over a queue the device had not kept. The row sat on screen until the
// next reload and was gone afterwards: the app said it did something it did not. The line reads the write's result now,
// and the rows that never landed come back out of the queue, so the screen matches the device.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);

  // Fill down through every chunk size, the way a real full store behaves: stopping at the first big chunk leaves
  // hundreds of KB free, and the app's small write then lands and tests nothing.
  const fill = () => p.evaluate(() => {
    const sizes = [256 * 1024, 64 * 1024, 16 * 1024, 4096, 1024, 256, 64, 16, 4, 1];
    let n = 0, full = false;
    for (const sz of sizes) {
      for (let i = 0; i < 400; i++) {
        try { localStorage.setItem('filler' + (n++), 'x'.repeat(sz)); } catch (e) { full = sz <= 1; break; }
      }
    }
    try { localStorage.setItem('filler-last', 'x'); localStorage.removeItem('filler-last'); full = false; } catch (e) { full = true; }
    return { full: full, keys: n };
  });
  const unfill = () => p.evaluate(() => { Object.keys(localStorage).filter(k => k.startsWith('filler')).forEach(k => localStorage.removeItem(k)); });
  const msg = () => p.evaluate(() => (document.getElementById('plPasteMsg') || {}).textContent.trim());
  const rows = () => p.evaluate(() => document.querySelectorAll('#queueList .lib-item').length);
  const stored = () => p.evaluate(() => ((JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue) || []).map(x => x.id));
  const paste = async url => {
    await p.evaluate(u => { document.getElementById('plPasteBox').value = u; document.getElementById('plPasteAdd').click(); }, url);
    await p.waitForTimeout(700);
  };

  const filled = await fill();
  assert.equal(filled.full, true, 'the device store is full: ' + JSON.stringify(filled));

  await paste('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  // Round 12435: this pinned the refusal's exact words, so improving the sentence turned it red. The subject is that the panel
  // says the write was refused rather than claiming an add; the sentence is the app's to change.
  assert.ok(/^Could not save/.test(String(await msg() || '').trim()) && String(await msg()).length > 40, 'a refused write is named, not claimed as an add: ' + await msg());
  await p.waitForTimeout(600);
  assert.equal(await rows(), 0, 'and the row that never landed is not left on screen');
  assert.deepEqual(await stored(), [], 'with nothing in the device store');

  // Room again: the same paste lands, and the row is really there.
  await unfill();
  await paste('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  assert.equal(await msg(), 'Added 1 to the queue.', 'a write that lands is still announced: ' + await msg());
  assert.equal(await rows(), 1, 'the row is on screen');
  assert.deepEqual(await stored(), ['dQw4w9WgXcQ'], 'and in the device store');

  assert.deepEqual(errors, []);
  console.log('PASS the paste panel names a refused write and keeps the queue it really has');
}).catch(e => { console.error(e); process.exitCode = 1; });
