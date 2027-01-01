// Round NNNNN (w11): a note longer than the limit is kept, not silently cut.
//
// The note box holds 600 characters (its own maxlength), so a person cannot type past the limit. A note longer than that
// can still reach the box: a restored backup, or a note written before the limit existed. The box showed it in full and the
// counter said "901 / 600", but every save cut it to 600 - so one more keystroke silently dropped the tail under a "Note
// saved" line. Measured on the base: a 900-character note, one character typed, the store holding 600.
//
// The box is the limit now; what it holds is what is saved. The guard drives the long note and the ordinary one, so the
// repair cannot be "save everything always" at the cost of the normal case.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';

test(async ({ p, boot }) => {
  await p.evaluate((A) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [A]: 'z'.repeat(900) }));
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
  await p.waitForTimeout(700);

  const read = () => p.evaluate((A) => {
    const b = document.getElementById('noteBox');
    const st = JSON.parse(localStorage.getItem('vp-notes.v1') || '{}');
    return { boxLen: b ? b.value.length : -1, counter: (document.getElementById('noteCount') || {}).textContent || '', status: (document.getElementById('noteStatus') || {}).textContent || '', stored: (st[A] || '').length };
  }, A);

  const shown = await read();
  assert.equal(shown.boxLen, 900, 'the restored note is on screen in full: ' + JSON.stringify(shown));
  assert.equal(shown.stored, 900, 'and the store still holds all of it: ' + JSON.stringify(shown));

  await p.evaluate(() => {
    const b = document.getElementById('noteBox');
    b.focus();
    b.value = b.value + 'Q';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(1100);
  const edited = await read();
  assert.equal(edited.boxLen, 901, 'one more character typed: ' + JSON.stringify(edited));
  assert.equal(edited.stored, 901, 'the save keeps every character, instead of dropping 301 under a saved line: ' + JSON.stringify(edited));

  // the ordinary case still saves exactly what was typed
  await p.evaluate(() => {
    const b = document.getElementById('noteBox');
    b.value = 'short note';
    b.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await p.waitForTimeout(1100);
  const short = await read();
  assert.equal(short.stored, 10, 'a short note saves its ten characters: ' + JSON.stringify(short));
  assert.equal(short.counter, '10 / 600', 'and the counter follows: ' + JSON.stringify(short));

  console.log('PASS shown=' + JSON.stringify(shown) + ' edited=' + JSON.stringify(edited) + ' short=' + JSON.stringify(short));
}).catch((e) => { console.error(e); process.exitCode = 1; });
