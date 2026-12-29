// Round NNNNN (w11): lyrics longer than the limit are kept, not silently cut.
//
// The twin of round 12942, in the card next to it. The lyrics box holds 4000 characters (its own maxlength), so a person
// cannot type past the limit; a longer lyric can still reach the box from a store written before the limit existed. The box
// showed it in full and the counter said "4501 / 4000", but every save cut it to 4000 - so one more keystroke silently
// dropped 501 characters under a "Lyrics saved" line. Measured on the base: 4500 characters, one character typed, the store
// holding 4000.
//
// The box is the limit now; what it holds is what is saved. The guard drives the long lyric and an ordinary short one, so
// the repair cannot be "save everything always" at the cost of the normal case.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';

test(async ({ p, boot }) => {
  await p.evaluate((A) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ [A]: 'la '.repeat(1500) }));
  }, A);
  await boot();
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.evaluate((A) => {
    document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=' + A;
    document.getElementById('loadBtn').click();
  }, A);
  await p.waitForTimeout(2400);
  const frame = await fake.playerFrame(p);
  await frame.evaluate(() => reply({ event: 'onReady' }));
  await p.waitForTimeout(400);
  await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
  await p.waitForTimeout(800);

  const read = () => p.evaluate((A) => {
    const b = document.getElementById('lyricsBox');
    const st = JSON.parse(localStorage.getItem('vp-lyrics.v1') || '{}');
    return { boxLen: b ? b.value.length : -1, counter: (document.getElementById('lyricsCount') || {}).textContent || '', status: (document.getElementById('lyricsStatus') || {}).textContent || '', stored: (st[A] || '').length };
  }, A);

  const shown = await read();
  assert.equal(shown.boxLen, 4500, 'the restored lyric is on screen in full: ' + JSON.stringify(shown));
  assert.equal(shown.stored, 4500, 'and the store holds all of it: ' + JSON.stringify(shown));

  await p.evaluate(() => {
    const b = document.getElementById('lyricsBox');
    b.focus();
    b.value = b.value + 'X';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(1300);
  const edited = await read();
  assert.equal(edited.boxLen, 4501, 'one more character typed: ' + JSON.stringify(edited));
  assert.equal(edited.stored, 4501, 'the save keeps every character, instead of dropping 501 under a saved line: ' + JSON.stringify(edited));

  await p.evaluate(() => {
    const b = document.getElementById('lyricsBox');
    b.value = 'one short line';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(1300);
  const short = await read();
  assert.equal(short.stored, 14, 'a short lyric saves its fourteen characters: ' + JSON.stringify(short));
  assert.equal(short.counter, '14 / 4000', 'and the counter follows: ' + JSON.stringify(short));

  console.log('PASS shown=' + JSON.stringify(shown) + ' edited=' + JSON.stringify(edited) + ' short=' + JSON.stringify(short));
}).catch((e) => { console.error(e); process.exitCode = 1; });
