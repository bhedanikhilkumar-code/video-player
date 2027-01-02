// Round 17526 (w9-notes): the moments file sentence says how many moments it saved, in words.
//
// The chip saves every saved moment as a text file. Round w9-notes added a count to that sentence, but the count landed
// in bare brackets after a full stop - "Started the text file download. (3) If no file appears..." - so the number named
// nothing, and in Hindi and Gujarati it named nothing at all. The copy chip beside it says "Moments copied (2)".
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const A = 'dQw4w9WgXcQ', B = 'aaaaaaaaaaa';
  await p.evaluate(([A, B]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'first video' }, { id: B, title: 'second video' }], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [A]: [{ t: 5 }, { t: 40, name: 'the middle' }], [B]: [{ t: 12, name: 'only one' }] }));
  }, [A, B]);
  await boot();
  await p.waitForSelector('#queueList .lib-open', { timeout: 20000 });
  await p.evaluate(() => { const r = document.querySelector('#queueList .lib-open'); if (r) r.click(); });
  await p.waitForTimeout(1500);
  const [download] = await Promise.all([
    p.waitForEvent('download', { timeout: 20000 }),
    p.evaluate(() => { const b = document.getElementById('markTxtBtn'); if (!b) throw new Error('no moments text-file chip'); b.click(); })
  ]);
  const tmp = '/tmp/w9-x6-' + process.pid + '.txt';
  await download.saveAs(tmp);
  const text = fs.readFileSync(tmp, 'utf8');
  try { fs.unlinkSync(tmp); } catch (e) {}
  const momentLines = text.split('\n').map(l => l.trim()).filter(l => /^\d+:\d\d/.test(l));
  assert.equal(momentLines.length, 3, 'premise: the file carries the three saved moments: ' + momentLines.length);
  await p.waitForFunction(() => {
    const t = document.getElementById('vpToast');
    return t && t.className.indexOf('show') >= 0 && (t.textContent || '').trim().length > 0;
  }, null, { timeout: 8000 });
  const toast = await p.evaluate(() => (document.getElementById('vpToast').textContent || '').trim());
  // the count carries the word it counts: "3 moments." - in English, Hindi or Gujarati
  assert.match(toast, /(^|[\s.])3\s*(moments|पल|ક્ષણ)\./, 'the sentence says how many moments it saved, in words: "' + toast + '"');
  assert.ok(toast.indexOf('(' + 3 + ')') < 0, 'the count is not a bare bracket after the full stop: "' + toast + '"');
  assert.deepEqual(errors, []);
  console.log('PASS the moments file sentence says how many moments it saved, in words');
}).catch(e => { console.error('FAIL', e && e.message); process.exit(1); });
