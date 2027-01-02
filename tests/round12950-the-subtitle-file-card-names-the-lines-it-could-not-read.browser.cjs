// Round 12950 (w11): the subtitle file card names the lines it could not read.
//
// A .srt whose timing line cannot be normalised loses that whole line - the converter hands the line to the browser as
// caption text, so no cue is ever made for it. Measured on the base: a ten-line file with four such lines loaded as
// "Subtitles loaded: film.srt (6 lines)" and said nothing about the four, so a person saw six captions where their file
// had ten and the row read as a complete load. The own-subtitle row beside it has said "N lines had a timing that could
// not be read." for the same file since round 9683.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');
const fx = require('./vp-fixtures.cjs');

const line = (i, head) => i + '\n' + head + '\nLine number ' + i;
// ten cues, half a second each, all inside the clip; four timing lines the converter cannot read
const BAD = [
  line(1, '00:00:00,000 --> 00:00:00,500'),
  line(2, '00:00:00,500 --> 00:00:01,000'),
  line(3, '00:00:01,0000 --> 00:00:01,500'),
  line(4, '00:00:01,500 --> 00:00:02,000'),
  line(5, '00:00:02,x00 --> 00:00:02,500'),
  line(6, '00:00:02,500 --> 00:00:03,000'),
  line(7, '00:00:03,000 --> 00:00:03,5000'),
  line(8, '00:00:03,500 --> 00:00:04,000'),
  line(9, '00:00:04,000 --> 00:00:04,5000'),
  line(10, '00:00:04,500 --> 00:00:05,000'),
].join('\n\n') + '\n';
const GOOD = [
  line(1, '00:00:00,000 --> 00:00:01,000'),
  line(2, '00:00:01,000 --> 00:00:02,000'),
  line(3, '00:00:02,000 --> 00:00:03,000'),
].join('\n\n') + '\n';

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.setInputFiles('#lpFile', fx.clip('six.mp4', 6));
  await p.waitForTimeout(2500);

  const read = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const msg = document.getElementById('lpSubMsg');
    const tt = Array.from(v.textTracks).find((t) => t.cues && t.cues.length);
    return { msg: (msg.textContent || '').replace(/\s+/g, ' ').trim(), cues: tt ? tt.cues.length : 0 };
  });

  await p.setInputFiles('#lpSubFile', { name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(BAD) });
  await p.waitForTimeout(1400);
  const bad = await read();
  assert.equal(bad.cues, 6, 'the six lines with readable timings are the ones that load: ' + JSON.stringify(bad));
  assert.notEqual(bad.msg.indexOf('(6 lines)'), -1, 'the row counts what loaded: ' + JSON.stringify(bad));
  assert.notEqual(bad.msg.indexOf('4 lines had a timing that could not be read.'), -1,
    'and it names the four lines it could not read, in the own row\'s words: ' + JSON.stringify(bad));

  await p.setInputFiles('#lpSubFile', { name: 'clean.srt', mimeType: 'text/plain', buffer: Buffer.from(GOOD) });
  await p.waitForTimeout(1400);
  const good = await read();
  assert.equal(good.cues, 3, 'a clean file loads all three lines: ' + JSON.stringify(good));
  assert.equal(good.msg.indexOf('could not be read'), -1, 'and a file with nothing wrong earns no such sentence: ' + JSON.stringify(good));

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS bad=' + JSON.stringify(bad.msg) + ' clean=' + JSON.stringify(good.msg));
}).catch((e) => { console.error(e); process.exitCode = 1; });
