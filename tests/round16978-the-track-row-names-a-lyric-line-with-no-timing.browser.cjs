// GUARD-BUDGET: 90
// Round 16978 (w2): the subtitle-file row names an .lrc line it could not time.
//
// Measured on the base: a three-line .lrc holding one line with no stamp loaded as "Subtitles loaded: mixed.lrc
// (2 lines)" with two cues and no word about the third. The own-subtitle row beside it has named exactly this since round
// 16974 ("1 line had no timing and was left out."); the same file told a person two different things depending on which
// row loaded it. A clean .lrc must stay silent about it.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');
const fx = require('./vp-fixtures.cjs');

const MIXED = '[00:00.50]first lyric line\nplain line with no timing\n[00:02.00]second lyric line\n';
const CLEAN = '[00:00.50]first lyric line\n[00:02.00]second lyric line\n';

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
    const tt = Array.from(v.textTracks).find((t) => t.cues && t.cues.length);
    return { msg: (document.getElementById('lpSubMsg').textContent || '').replace(/\s+/g, ' ').trim(),
             cues: tt ? tt.cues.length : 0 };
  });
  const pick = async (name, body) => {
    await p.setInputFiles('#lpSubFile', { name, mimeType: 'text/plain', buffer: Buffer.from(body) });
    await p.waitForTimeout(2000);
    return read();
  };

  const mixed = await pick('mixed.lrc', MIXED);
  assert.equal(mixed.cues, 2, 'the two timed lines load as cues: ' + JSON.stringify(mixed));
  assert.notEqual(mixed.msg.indexOf('Subtitles loaded: mixed.lrc (2 lines)'), -1, 'and the row counts them: ' + mixed.msg);
  assert.notEqual(mixed.msg.indexOf('1 line had no timing and was left out.'), -1,
    'the row names the line it could not time, in the own row\'s words: ' + mixed.msg);

  const clean = await pick('clean.lrc', CLEAN);
  assert.equal(clean.cues, 2, 'a clean file loads both lines: ' + JSON.stringify(clean));
  assert.equal(clean.msg.indexOf('had no timing'), -1, 'and earns no such sentence: ' + clean.msg);

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS mixed=' + JSON.stringify(mixed) + ' clean=' + JSON.stringify(clean));
}).catch((e) => { console.error(e); process.exitCode = 1; });
