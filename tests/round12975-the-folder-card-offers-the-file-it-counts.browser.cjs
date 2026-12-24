// Round 12975 (w11): the folder card offers the language-suffixed file it counts.
//
// Measured on the base with film.mp4 open and both film.srt and film.en.srt picked: "Subtitle files in this session: 2",
// status "Matched subtitle film.srt", and one chip - film.srt, the file that had just loaded by itself. The second file was
// counted and never offered, and the card's own hint says language-suffixed versions are offered, not guessed.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');
const fx = require('./vp-fixtures.cjs');

const line = (i, head) => i + '\n' + head + '\nLine number ' + i;
const SRT = [
  line(1, '00:00:00,000 --> 00:00:01,000'),
  line(2, '00:00:01,000 --> 00:00:02,000'),
].join('\n\n') + '\n';

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.setInputFiles('#lpFile', fx.clip('film.mp4', 6));
  await p.waitForTimeout(2500);

  const read = () => p.evaluate(() => {
    const g = (id) => { const e = document.getElementById(id); return e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '(none)'; };
    return { count: g('batchCount276'), status: g('batchStatus276'), chips: Array.from(document.querySelectorAll('#batchMatches276 button')).map((b) => b.textContent) };
  });

  await p.setInputFiles('#batchFiles276', [
    { name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) },
    { name: 'film.en.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) },
  ]);
  await p.waitForTimeout(900);
  const two = await read();
  assert.equal(two.count, 'Subtitle files in this session: 2', 'both files are in the batch: ' + JSON.stringify(two));
  assert.notEqual(two.status.indexOf('Matched subtitle film.srt'), -1, 'the exact match loads itself: ' + JSON.stringify(two));
  assert.deepEqual(two.chips, ['film.en.srt'], 'and the suffixed file is offered beside it, so the count and the offer agree: ' + JSON.stringify(two));

  // the offered file is a real choice, not a label
  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#batchMatches276 button')).find((x) => x.textContent === 'film.en.srt');
    if (b) b.click();
  });
  await p.waitForTimeout(900);
  const picked = await read();
  assert.notEqual(picked.status.indexOf('Matched subtitle film.en.srt'), -1, 'tapping it loads that file: ' + JSON.stringify(picked));

  // a video with only a suffixed file is unchanged: the suffixed file is the offer
  await p.setInputFiles('#batchFiles276', [{ name: 'film.en.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) }]);
  await p.waitForTimeout(900);
  const only = await read();
  assert.equal(only.status, 'Choose a matching subtitle', 'a suffixed file on its own is offered, not guessed: ' + JSON.stringify(only));
  assert.deepEqual(only.chips, ['film.en.srt'], 'and it is the chip: ' + JSON.stringify(only));

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS two=' + JSON.stringify(two) + ' picked=' + JSON.stringify(picked.status) + ' only=' + JSON.stringify(only.status));
}).catch((e) => { console.error(e); process.exitCode = 1; });
