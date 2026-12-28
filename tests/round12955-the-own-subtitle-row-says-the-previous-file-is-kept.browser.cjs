// Round 12955 (w11): the own subtitle row says a refused file left the previous file alone.
//
// Measured on the base: with good.srt loaded, picking a .txt renamed .srt said "No subtitle lines found in that file." and
// nothing else - while good.srt was still the loaded file, and the +0.5 s chip straight after still worked on it. A person
// could not tell whether the subtitles they were relying on had survived. The <track> row beside it has said "Your previous
// subtitles are unchanged." for the same refusal since round 499.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';
const B = 'bbb222ccc33';

const line = (i, head) => i + '\n' + head + '\nLine number ' + i;
const GOOD = [
  line(1, '00:00:00,000 --> 00:00:01,000'),
  line(2, '00:00:01,000 --> 00:00:02,000'),
  line(3, '00:00:02,000 --> 00:00:03,000'),
].join('\n\n') + '\n';
const PROSE = 'Shopping list\nmilk\neggs\nbread\n\nRemember to call the plumber on Tuesday.\n';

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);

  const open = async (id) => {
    await p.evaluate((id) => {
      document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + id;
      document.getElementById('loadBtn').click();
    }, id);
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
  };
  const msg = () => p.evaluate(() => (document.getElementById('subMsg314').textContent || '').replace(/\s+/g, ' ').trim());
  const pick = async (name, body) => {
    await p.setInputFiles('#subFile314', { name, mimeType: 'text/plain', buffer: Buffer.from(body) });
    await p.waitForTimeout(1300);
    return msg();
  };
  const nudge = async () => {
    await p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').trim() === '+0.5s');
      if (b) b.click();
    });
    await p.waitForTimeout(800);
    return msg();
  };

  await open(A);
  const loaded = await pick('good.srt', GOOD);
  assert.notEqual(loaded.indexOf('Subtitles loaded: good.srt (3 lines)'), -1, 'the first file loads: ' + loaded);

  const refused = await pick('notes.srt', PROSE);
  assert.notEqual(refused.indexOf('No subtitle lines found in that file.'), -1, 'the wrong file is refused, and says why: ' + refused);
  assert.notEqual(refused.indexOf('Your previous subtitles are unchanged.'), -1,
    'and it says the file that was already loaded is still loaded, in the <track> row\'s words: ' + refused);

  const afterNudge = await nudge();
  assert.notEqual(afterNudge.indexOf('good.srt'), -1, 'the previous file really is still the loaded one: ' + afterNudge);
  assert.notEqual(afterNudge.indexOf('Shifted by'), -1, 'and still answers the timing chips: ' + afterNudge);

  // a video with nothing loaded must not be told a file it does not have is unchanged
  await open(B);
  const bare = await pick('notes.srt', PROSE);
  assert.equal(bare, 'No subtitle lines found in that file.', 'with no file loaded there is nothing to reassure: ' + bare);

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS refused=' + JSON.stringify(refused) + ' bare=' + JSON.stringify(bare) + ' nudge=' + JSON.stringify(afterNudge));
}).catch((e) => { console.error(e); process.exitCode = 1; });
