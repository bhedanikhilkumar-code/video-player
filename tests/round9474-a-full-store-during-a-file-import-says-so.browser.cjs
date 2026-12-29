// Round 9474: with the device store full, the paste panel reads the write and says "Could not save. Device storage may
// be full." (round 9320). The .txt import drives the same handler, then builds its own line from what grew and what
// stayed in the box - so on a full store it replaced that sentence with "Added 0 to the queue. 2 links kept in the box -
// make room in the queue and add again.", which blames the queue for a write the device refused.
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
  const importFile = async text => {
    await p.evaluate(t => {
      const dt = new DataTransfer();
      dt.items.add(new File([t], 'queue.txt', { type: 'text/plain' }));
      const inp = document.getElementById('queueTxtFile');
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, text);
    await p.waitForTimeout(2500);
    return msg();
  };
  const file = '1. First title\nhttps://youtu.be/dQw4w9WgXcQ\n\n2. Second title\nhttps://youtu.be/9bZkp7q19f0\n';

  const filled = await fill();
  assert.equal(filled.full, true, 'the store is full before the import: ' + JSON.stringify(filled));
  const refused = await importFile(file);
  assert.match(refused, /Could not save|storage/i, 'a refused write is named as storage, not as room in the queue: ' + refused);
  assert.doesNotMatch(refused, /make room in the queue/, 'and the queue is not blamed for it: ' + refused);

  await unfill();
  const ok = await importFile(file);
  assert.match(ok, /Added/, 'with room again the same file lands: ' + ok);
  assert.deepEqual(errors, []);
  console.log('PASS a full store during a file import is named as storage, and the same file lands once there is room');
}).catch(error => { console.error(error); process.exitCode = 1; });
