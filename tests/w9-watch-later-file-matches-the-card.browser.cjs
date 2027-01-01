// Round 17425 (w9-notes): the Watch later text file lists exactly the rows the card shows, in its order.
//
// The file's rows and the card's rows are the same list read twice: the card is what the person sees, the file is what
// they keep. Round 17374 pinned the file's shape and round 5643 pinned that the file follows the search; nothing held
// the two counts together, so a card that hides a row the file keeps (or the other way round) would go unnoticed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa', C = 'bbbbbbbbbbb';
  await p.evaluate(([A, B, C]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], hist: [],
      later: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }, { id: C, title: 'third video' }]
    }));
  }, [A, B, C]);
  await boot();
  await p.waitForTimeout(1500);
  const cardRows = await p.evaluate(() => {
    const l = document.getElementById('laterList');
    if (!l) return -1;
    return Array.from(l.querySelectorAll('li, .row, [data-id]')).filter(e => (e.textContent || '').trim().length > 0).length;
  });
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('laterTxtBtn'); if (!b) throw new Error('no Watch later text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-x2-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  const numbered = text.split('\n').map(l => l.trim()).filter(l => /^\d+\. /.test(l));
  assert.ok(cardRows >= 3, 'premise: the card shows the three rows: ' + cardRows);
  assert.equal(numbered.length, cardRows, 'the file has one numbered row per row the card shows: file ' + numbered.length + ' vs card ' + cardRows);
  assert.deepEqual(numbered.map(l => l.replace(/^\d+\. /, '')), ['first video', 'second video', 'third video'],
    'and the rows are the same, in the same order: ' + JSON.stringify(numbered));
  assert.deepEqual(errors, []);
  console.log('PASS the Watch later text file lists exactly the rows the card shows, in its order');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
