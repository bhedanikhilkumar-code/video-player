// Round 9481: the .txt import's own line named the rows it added and the rows it kept in the box for a full queue -
// and the rows it skipped were in neither count. Measured with the queue at 40 and a file of 32 rows (30 new, 2 already
// queued): "Added 10 to the queue. 20 links kept in the box - make room in the queue and add again." over 32 rows, so
// two were unaccounted for. The skipped rows are named with the sentence the paste panel already uses, and only when
// there are some.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const id = i => ('a' + i + 'xxxxxxxxxx').slice(0, 11);
  const file = n => { const rows = []; for (let i = 0; i < n; i++) rows.push((i + 1) + '. Title ' + i + '\nhttps://youtu.be/' + id(i)); return rows.join('\n\n') + '\n'; };
  const importFile = async text => {
    await p.evaluate(t => {
      const dt = new DataTransfer();
      dt.items.add(new File([t], 'queue.txt', { type: 'text/plain' }));
      const inp = document.getElementById('queueTxtFile');
      inp.files = dt.files;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, text);
    await p.waitForTimeout(2500);
    return p.evaluate(() => ({
      line: (document.getElementById('plPasteMsg') || {}).textContent.trim(),
      q: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length,
    }));
  };

  // A file bigger than the cap: both counts named, and no skipped sentence, because nothing was skipped.
  await p.evaluate(() => localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })));
  await boot();
  const big = await importFile(file(120));
  assert.equal(big.q, 50, 'the queue fills to its cap: ' + big.q);
  assert.match(big.line, /^Added 50 to the queue\./, 'the added rows are named: ' + big.line);
  assert.match(big.line, /70 links kept in the box/, 'and the rows that did not fit: ' + big.line);
  assert.doesNotMatch(big.line, /skipped/, 'nothing was skipped, so nothing says it was: ' + big.line);

  // A file that fits: exactly what it said before this round.
  await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('vp-library.v1')); l.queue = []; localStorage.setItem('vp-library.v1', JSON.stringify(l)); });
  await boot();
  const small = await importFile(file(10));
  assert.equal(small.line, 'Added 10 to the queue.', 'a clean import reads as it did: ' + small.line);

  // Both cases in one import: the queue at 40, 30 new rows and 2 already queued.
  await p.evaluate(() => {
    const q = []; for (let i = 0; i < 40; i++) q.push({ id: ('z' + i + 'xxxxxxxxxx').slice(0, 11), title: 'Q ' + i });
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q, favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  const rows = []; for (let i = 0; i < 30; i++) rows.push((i + 1) + '. Title ' + i + '\nhttps://youtu.be/' + id(i));
  rows.push('31. Dup one\nhttps://youtu.be/' + ('z0xxxxxxxxxx').slice(0, 11));
  rows.push('32. Dup two\nhttps://youtu.be/' + ('z1xxxxxxxxxx').slice(0, 11));
  const both = await importFile(rows.join('\n\n') + '\n');
  assert.equal(both.q, 50, 'ten fitted: ' + both.q);
  assert.match(both.line, /^Added 10 to the queue\./, 'the added rows are named: ' + both.line);
  assert.match(both.line, /20 links kept in the box/, 'the rows that did not fit are named: ' + both.line);
  assert.match(both.line, /2 skipped \(not a YouTube link, already queued, or queue full\)\./, 'and the two already-queued rows are named, so all 32 are accounted for: ' + both.line);
  assert.deepEqual(errors, []);
  console.log('PASS a file import accounts for every row: added, kept for a full queue, and skipped, each named when it applies');
}).catch(error => { console.error(error); process.exitCode = 1; });
