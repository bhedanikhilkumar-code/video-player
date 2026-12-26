// Round 13013 (w11): the transcript card keeps a refused file out of its skip count.
//
// Measured on the base: good.srt loaded, then a prose file refused, read "No readable subtitle lines found in prose.srt.
// Nothing changed - skippy.srt is still open. Skipped 1 subtitle line whose timing or text could not be used." The 1 was the
// refused file's, printed beside a sentence about the file that is still open, which had skipped 2.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const line = (i, h, t) => i + '\n' + h + '\n' + t;
const SKIPPY = [
  line(1, '00:00:01,000 --> 00:00:02,000', 'Alpha'),
  line(2, '00:00:0x,000 --> 00:00:03,000', 'Broken one'),
  line(3, '00:00:03,000 --> 00:00:04,000', 'Beta'),
  '4\n00:00:04,000 --> 00:00:05,000\n',
].join('\n\n') + '\n';

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => { const c = document.getElementById('transcriptCard261'); if (c) c.open = true; });
  await p.waitForTimeout(300);
  const read = () => p.evaluate(() => ({
    name: (document.getElementById('trName261').textContent || '').replace(/\s+/g, ' ').trim(),
    notice: (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim(),
  }));

  await p.setInputFiles('#trFile261', { name: 'skippy.srt', mimeType: 'text/plain', buffer: Buffer.from(SKIPPY) });
  await p.waitForTimeout(1200);
  const loaded = await read();
  assert.equal(loaded.name, 'skippy.srt', 'the file loads: ' + JSON.stringify(loaded));
  assert.notEqual(loaded.notice.indexOf('Skipped 2 subtitle lines'), -1, 'and its own two dropped lines are named: ' + JSON.stringify(loaded));

  await p.setInputFiles('#trFile261', { name: 'prose.srt', mimeType: 'text/plain', buffer: Buffer.from('just some words\nand more\n') });
  await p.waitForTimeout(1200);
  const refused = await read();
  assert.equal(refused.name, 'skippy.srt', 'the open file is unchanged: ' + JSON.stringify(refused));
  assert.notEqual(refused.notice.indexOf('No readable subtitle lines found in prose.srt'), -1, 'the refusal names the refused file: ' + JSON.stringify(refused));
  assert.equal(refused.notice.indexOf('Skipped'), -1,
    'and it does not print a skip count beside a sentence about a different file: ' + JSON.stringify(refused));

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS loaded=' + JSON.stringify(loaded.notice) + ' refused=' + JSON.stringify(refused.notice));
}).catch((e) => { console.error(e); process.exitCode = 1; });
