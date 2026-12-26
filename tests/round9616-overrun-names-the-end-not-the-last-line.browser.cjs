// Round 9616 (w2): the overrun line named the last line, but its number came from the furthest end across all cues.
//
// The sentence read "The last line ends at 0:10, but this video ends at 0:02..." and the 0:10 was computed as the
// largest cue end, not the end of the last cue. On a file whose third cue runs past the video and whose last cue ends
// inside it, the card told a person the last line ended at a time that belongs to another line - the number was right
// and the line it was pinned to was wrong. The sentence now names the end by the time the card prints for it and says
// nothing about which line it is, so it is true whether one line overruns or several.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  const read = () => p.evaluate(() => {
    const el = document.getElementById('trMismatch261');
    return el ? { hidden: el.hidden, text: (el.textContent || '').replace(/\s+/g, ' ').trim() } : null;
  });
  const pick = async (f) => {
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, f));
    await p.waitForTimeout(900);
  };
  for (const lang of ['en', 'hi', 'gu']) {
    await p.evaluate((l) => { const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); s.lang = l; s.langPick360 = true; localStorage.setItem('vp-prefs.v1', JSON.stringify(s)); }, lang);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9572-25fps.mp4'));
    await p.waitForFunction(() => lpVideo.readyState >= 2, null, { timeout: 30000 });
    await p.evaluate(() => { const d = document.getElementById('transcriptCard261'); if (d && !d.open) d.open = true; });

    // Cue 3 runs 0.8 s to 10 s; cue 4, the last line, ends at 1.5 s.
    await pick('round9616-mid-overrun.vtt');
    const mid = await read();
    assert.ok(mid && !mid.hidden, lang + ': the card states the overrun');
    assert.ok(/0:10/.test(mid.text), lang + ': it names the end that is past the video (' + mid.text + ')');
    assert.ok(/0:02/.test(mid.text), lang + ': and where this video ends');
    const saysLast = await p.evaluate(() => window.T('The last line ends at {l}, but this video ends at {e}. If this is the wrong video, change the playback target.').replace('{l}', '0:10').replace('{e}', '0:02'));
    assert.notEqual(mid.text, saysLast, lang + ': it does not claim the last line ends at 0:10 when the last line ends at 0:01');

    // The known case, where the overrunning cue is the last one, still says the same true thing.
    await pick('round9616-last-overrun.vtt');
    const last = await read();
    assert.ok(last && !last.hidden, lang + ': the last-line overrun is still stated');
    assert.ok(/0:40/.test(last.text) && /0:02/.test(last.text), lang + ': with both times (' + last.text + ')');

    // A file that fits the video says nothing.
    await pick('round9508-inside.vtt');
    const quiet = await read();
    assert.ok(quiet && quiet.hidden, lang + ': a file inside the video gets no overrun line');
  }
  assert.deepEqual(errors, []);
  console.log('PASS the overrun line names the end, not the last line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
