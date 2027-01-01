// Round 12976 (w11): the folder card says how many files it skipped and why.
//
// Measured on the base: a folder of one exact match, one file over 2 MB and one .txt read "Subtitle files in this session: 1"
// beside "Some files were skipped (SRT/VTT, up to 2 MB each, 200 files maximum)." The count said one, the warning said
// something had gone, and neither said how many or which rule took them.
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
    const w = document.getElementById('batchWarning276');
    return { count: g('batchCount276'), warn: w && !w.hidden ? g('batchWarning276') : '(hidden)' };
  });

  const big = { name: 'huge.srt', mimeType: 'text/plain', buffer: Buffer.alloc(2 * 1024 * 1024 + 8, 0x61) };
  await p.setInputFiles('#batchFiles276', [
    { name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) },
    big,
    { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('prose\n') },
  ]);
  await p.waitForTimeout(900);
  const mixed = await read();
  assert.equal(mixed.count, 'Subtitle files in this session: 1', 'only the readable subtitle file is kept: ' + JSON.stringify(mixed));
  assert.equal(mixed.warn, '2 files were skipped: 1 was not an SRT or VTT file, 1 was over 2 MB.',
    'and the warning says how many and why: ' + JSON.stringify(mixed));

  // one rule only
  await p.setInputFiles('#batchFiles276', [
    { name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) },
    big,
  ]);
  await p.waitForTimeout(900);
  const one = await read();
  assert.equal(one.warn, '1 file was skipped: 1 was over 2 MB.', 'one file, one reason: ' + JSON.stringify(one));

  // nothing skipped: no warning at all
  await p.setInputFiles('#batchFiles276', [{ name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) }]);
  await p.waitForTimeout(900);
  const clean = await read();
  assert.equal(clean.warn, '(hidden)', 'a folder with nothing to skip earns no warning: ' + JSON.stringify(clean));

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS mixed=' + JSON.stringify(mixed.warn) + ' one=' + JSON.stringify(one.warn));
}).catch((e) => { console.error(e); process.exitCode = 1; });
