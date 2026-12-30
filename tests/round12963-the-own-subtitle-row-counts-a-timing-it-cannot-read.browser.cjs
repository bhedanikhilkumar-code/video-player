// Round 12963 (w11): the own subtitle row counts a line whose timing cannot be read.
//
// Measured on the base: a five-line .srt with two unreadable timing lines read "Subtitles loaded: bad.srt (3 lines)" and said
// nothing about the two. The parser drops such a block whole - the block has a "-->", so the no-timing branch steps over it,
// and the line then returned without recording anything - so nothing was absorbed into a neighbour either. The <track> row
// has named the same file since round 12950.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';
const line = (i, head) => i + '\n' + head + '\nLine number ' + i;
const BAD = [
  line(1, '00:00:00,000 --> 00:00:01,000'),
  line(2, '00:00:01,000 --> 00:00:02,000'),
  line(3, '00:00:02,0000 --> 00:00:03,000'),
  line(4, '00:00:03,000 --> 00:00:04,000'),
  line(5, '00:00:04,x00 --> 00:00:05,000'),
].join('\n\n') + '\n';
const CLEAN = [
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
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.evaluate((A) => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + A;
    document.getElementById('loadBtn').click();
  }, A);
  // Round 16081 (w11): the controls panel opens on its own 2.1-3.7 s after a link loads, measured on the
  // base with the fake player and no player events at all, so a fixed 2.4 s wait sometimes read a panel
  // that had not opened yet and reported it as "waiting for locator". Wait for the panel itself.
  await p.waitForSelector('#controls:not([hidden])', { timeout: 30000 });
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
    await p.waitForTimeout(1300);
    return msg();
  };

  const bad = await pick('bad.srt', BAD);
  assert.notEqual(bad.indexOf('Subtitles loaded: bad.srt (3 lines)'), -1, 'the three readable lines load: ' + bad);
  assert.notEqual(bad.indexOf('2 lines had a timing that could not be read.'), -1,
    'and the row names the two it could not read, in the words the <track> row uses: ' + bad);

  const clean = await pick('clean.srt', CLEAN);
  assert.notEqual(clean.indexOf('Subtitles loaded: clean.srt (3 lines)'), -1, 'a clean file loads: ' + clean);
  assert.equal(clean.indexOf('could not be read'), -1, 'and earns no such sentence: ' + clean);

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS bad=' + JSON.stringify(bad) + ' clean=' + JSON.stringify(clean));
}).catch((e) => { console.error(e); process.exitCode = 1; });
