// Round NNNNN (w11): the chapters paste counts the times it already had.
//
// The "Add chapters from a typed list" box reports what it did in one line: how many moments it added, then how many it
// skipped and why - past the end of the video (12858) or the 30-moment cap. A line whose time is already in the list was
// dropped with no count at all, so pasting the same chapter list twice answered "No new times found - write lines like
// 1:23 Chorus.": the times were found and read, and the app asked the person to write the lines they had just written
// correctly. Measured on the base, and it is the same sentence round 12831 fixed for times past the end of the video.
//
// The four readings the guard holds: a clean paste adds and says so; the same paste again says nothing was added and names
// the repeats; a paste of one repeat and one new moment says both; and a paste of prose still gets the format hint, because
// those lines really did not parse.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');

const A = 'dQw4w9WgXcQ';

test(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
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
  await frame.evaluate(() => reply({ event: 'infoDelivery', info: { currentTime: 5, duration: 60 } }));
  await p.waitForTimeout(700);

  const paste = async (text) => {
    await p.evaluate((t) => {
      const ta = document.getElementById('markPasteText');
      ta.value = t;
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('markPasteAdd').click();
    }, text);
    await p.waitForTimeout(800);
    return p.evaluate((A) => {
      const msg = document.getElementById('markPasteMsg');
      const store = JSON.parse(localStorage.getItem('vp-marks.v1') || '{}');
      return { msg: msg ? (msg.textContent || '').replace(/\s+/g, ' ').trim() : '', n: (store[A] || []).length };
    }, A);
  };

  const first = await paste('0:00 Intro\n0:20 Verse\n0:40 Chorus');
  assert.equal(first.msg, 'Added 3 moments.', 'a clean paste says what it added: ' + JSON.stringify(first));
  assert.equal(first.n, 3, 'and the store holds the three: ' + JSON.stringify(first));

  const again = await paste('0:00 Intro\n0:20 Verse\n0:40 Chorus');
  assert.equal(again.n, 3, 'pasting the same list again adds nothing: ' + JSON.stringify(again));
  assert.equal(again.msg, 'No new moments were added. 3 skipped: already in the list.', 'and the line says why, instead of asking for lines that were read: ' + JSON.stringify(again));

  const mixed = await paste('0:00 Intro\n0:10 New one');
  assert.equal(mixed.n, 4, 'one repeat and one new moment: the new one lands: ' + JSON.stringify(mixed));
  assert.equal(mixed.msg, 'Added 1 moment. 1 skipped: already in the list.', 'and the line counts both: ' + JSON.stringify(mixed));

  const prose = await paste('just some prose\nno times here');
  assert.equal(prose.msg, 'No new times found - write lines like 1:23 Chorus.', 'lines with no time at all still get the format hint: ' + JSON.stringify(prose));

  // the same sentence in Hindi: the row is new copy, so the guard renders it rather than only checking it exists
  await p.evaluate(() => document.getElementById('langBtn').click());
  await p.waitForTimeout(900);
  const hi = await paste('0:00 Intro\n0:20 Verse\n0:40 Chorus');
  assert.equal(hi.msg, '\u0915\u094b\u0908 \u0928\u092f\u093e \u092a\u0932 \u0928\u0939\u0940\u0902 \u091c\u094b\u0921\u093c\u093e \u0917\u092f\u093e. 3 \u091b\u094b\u0921\u093c\u0947 \u0917\u090f: \u092a\u0939\u0932\u0947 \u0938\u0947 \u0932\u093f\u0938\u094d\u091f \u092e\u0947\u0902 \u0939\u0948\u0902.', 'the whole line is rendered in Hindi, the new row included: ' + JSON.stringify(hi));

  console.log('PASS first=' + JSON.stringify(first) + ' again=' + JSON.stringify(again) + ' mixed=' + JSON.stringify(mixed) + ' prose=' + JSON.stringify(prose) + ' hi=' + JSON.stringify(hi));
}).catch((e) => { console.error(e); process.exitCode = 1; });
