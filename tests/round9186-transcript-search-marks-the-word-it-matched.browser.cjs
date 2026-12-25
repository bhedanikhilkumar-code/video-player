// Round 9186: the transcript reader's search marks the word it matched.
//
// The reader filters its lines with a raw comparison and marks the hit with a helper that only knows
// about case. A Hindi transcript is written with the chandrabindu and the nukta, so a search typed the
// plain way - the same word, the other spelling - found nothing at all. Folding the filter alone would
// be worse than nothing: the line would appear with no mark on the word that matched, and the mark is
// the claim the search makes.
//
// Both sides fold now, and the mark maps back to the original characters, so the run covers the word.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate(() => {
    const k = 'vp-prefs.v1', v = JSON.parse(localStorage.getItem(k) || '{}');
    v.lang = 'hi'; v.langPick360 = true; localStorage.setItem(k, JSON.stringify(v));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  await p.evaluate(() => { const c = document.getElementById('transcriptCard261'); if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); } });
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(900);

  const read = async (word) => p.evaluate((w) => {
    const box = document.getElementById('trSearch261');
    box.value = w; box.dispatchEvent(new Event('input', { bubbles: true }));
    const rows = Array.from(document.querySelectorAll('#transcriptCard261 [data-cue261]')).filter((b) => !b.hidden && b.offsetParent !== null);
    const marks = rows.map((b) => Array.from(b.querySelectorAll('.lshl5558')).map((m) => m.textContent).join('|')).filter(Boolean);
    return { rows: rows.length, marks };
  }, word);

  // The line reads "आँकड़े बढ़ रहे हैं". Typed with an anusvara and no nukta it is the same word.
  const exact = await read('आँकड़े');
  assert.ok(exact.rows > 0, 'the exact spelling finds the line (' + exact.rows + ')');
  assert.ok(exact.marks.length > 0, 'and marks it (' + exact.marks.join(',') + ')');

  const plain = await read('आंकडे');
  assert.ok(plain.rows > 0, 'the plain spelling finds the same line (' + plain.rows + ')');
  assert.ok(plain.marks.length > 0, 'and marks it too (' + plain.marks.join(',') + ')');
  assert.ok(/आँकड़े/.test(plain.marks.join(' ')), 'the marked run is the word in the line (' + plain.marks.join(',') + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the transcript search marks the word it matched');
}).catch((e) => { console.error(e); process.exitCode = 1; });
