// Round 9188: the "find in all" searches fold the text the reader typed.
//
// Two cards search everything saved on the device - one for moments and timed notes, one for moments
// alone - and both compared each store's text raw. A moment named "फ़ाइल का पल" answered "फ़ाइल" and was
// invisible to "फाइल", and the same for a lyric or a note written with the chandrabindu. That text is the
// reader's own, so it is the text most likely to be typed the other way.
//
// Every store's text folds now. The video titles beside them still compare raw, which is the next piece of
// this class rather than part of this round.
const assert = require('node:assert/strict');

const ID = 'dQw4w9WgXcQ';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.evaluate((id) => {
    localStorage.setItem('vp-marks.v1', JSON.stringify({ [id]: [{ t: 12, name: 'फ़ाइल का पल' }] }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ [id]: 'आँकड़े वाला गीत' }));
  }, ID);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const find = (word) => p.evaluate((w) => new Promise((res) => {
    const inp = document.getElementById('findAllIn388'), out = document.getElementById('findAllOut388');
    inp.value = w; inp.dispatchEvent(new Event('input', { bubbles: true }));
    setTimeout(() => res(out.textContent.trim()), 700);
  }), word);

  const momentExact = await find('फ़ाइल');
  assert.ok(/फ़ाइल का पल/.test(momentExact), 'the exact spelling finds the moment (' + momentExact.slice(0, 60) + ')');
  const momentPlain = await find('फाइल');
  assert.ok(/फ़ाइल का पल/.test(momentPlain), 'the plain spelling finds the moment too (' + momentPlain.slice(0, 60) + ')');

  const lyricExact = await find('आँकड़े');
  assert.ok(/गीत/.test(lyricExact), 'the exact spelling finds the lyric (' + lyricExact.slice(0, 60) + ')');
  const lyricPlain = await find('आंकडे');
  assert.ok(/गीत/.test(lyricPlain), 'the plain spelling finds the lyric too (' + lyricPlain.slice(0, 60) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the find-in-all searches fold the text the reader typed');
}).catch((e) => { console.error(e); process.exitCode = 1; });
