// GUARD-BUDGET: 90
// Round 16957 (w2): a lyric line with no timing in an .lrc file is named by the row, not dropped in silence.
//
// Measured on the base: a three-line .lrc holding one line with no stamp read "Subtitles loaded: mixed.lrc (2 lines)" and
// said nothing about the third. The .srt/.vtt path has counted exactly this since round 9678 ("N lines had no timing and
// were left out"), because a person who wrote three lines and sees two should be told which one went.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';
const MIXED = '[00:02.00]first line\nplain line with no timing\n[00:05.00]second line\n';
const CLEAN = '[00:02.00]first line\n[00:05.00]second line\n';

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.evaluate((A) => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + A;
    document.getElementById('loadBtn').click();
  }, A);
  await p.waitForSelector('#controls:not([hidden])', { timeout: 90000 });
  await p.waitForTimeout(2400);
  const frame = await fake.playerFrame(p);
  await frame.evaluate(() => reply({ event: 'onReady' }));
  await p.waitForTimeout(300);
  await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
  await frame.evaluate(() => reply({ event: 'infoDelivery', info: { currentTime: 5, duration: 60 } }));
  await p.waitForTimeout(700);
  const msg = () => p.evaluate(() => (document.getElementById('subMsg314').textContent || '').replace(/\s+/g, ' ').trim());
  const pick = async (name, body) => {
    await p.setInputFiles('#subFile314', { name, mimeType: 'text/plain', buffer: Buffer.from(body) });
    await p.waitForTimeout(1500);
    return msg();
  };

  const mixed = await pick('mixed.lrc', MIXED);
  assert.notEqual(mixed.indexOf('Subtitles loaded: mixed.lrc (2 lines)'), -1, 'the two timed lines load: ' + mixed);
  assert.notEqual(mixed.indexOf('1 line had no timing and was left out.'), -1,
    'and the row names the line it could not time, in the words the .srt/.vtt path uses: ' + mixed);

  const clean = await pick('clean.lrc', CLEAN);
  assert.notEqual(clean.indexOf('Subtitles loaded: clean.lrc (2 lines)'), -1, 'a clean file loads: ' + clean);
  assert.equal(clean.indexOf('had no timing'), -1, 'and earns no such sentence: ' + clean);

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS mixed=' + JSON.stringify(mixed) + ' clean=' + JSON.stringify(clean));
}).catch((e) => { console.error(e); process.exitCode = 1; });
