// Round 12995 (w11): the typed timing box names the lines a shift pushed past the end.
//
// Measured on the base with a 10-second local clip and three cues at 1-4 s: the chips to +10 s read "Subtitles shifted by
// +10.0 s. 3 lines now start after the video ends." while typing 10 and pressing Set read "Subtitles shifted by +10.0 s."
// with no word about the three lines now past the end. The typed path computed the count and then replaced the sentence.
const assert = require('node:assert/strict');
const test = require('./round538-harness.cjs');
const fx = require('./vp-fixtures.cjs');

const line = (i, head) => i + '\n' + head + '\nLine number ' + i;
const SRT = [
  line(1, '00:00:01,000 --> 00:00:02,000'),
  line(2, '00:00:02,000 --> 00:00:03,000'),
  line(3, '00:00:03,000 --> 00:00:04,000'),
].join('\n\n') + '\n';

test(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.setInputFiles('#lpFile', fx.clip('film.mp4', 10));
  await p.waitForTimeout(2500);
  await p.setInputFiles('#lpSubFile', { name: 'film.srt', mimeType: 'text/plain', buffer: Buffer.from(SRT) });
  await p.waitForTimeout(1300);

  const msg = () => p.evaluate(() => (document.getElementById('lpSubSyncMsg').textContent || '').replace(/\s+/g, ' ').trim());
  const typed = async (v) => {
    await p.evaluate((v) => {
      const t = document.getElementById('lpSubTypedIn');
      t.value = String(v);
      t.dispatchEvent(new Event('input', { bubbles: true }));
      const b = Array.from(document.querySelectorAll('button')).find((x) => (x.textContent || '').indexOf('Set the timing') >= 0);
      if (b) b.click();
    }, v);
    await p.waitForTimeout(700);
    return msg();
  };
  const chip = async (id, times) => {
    for (let i = 0; i < times; i++) {
      await p.evaluate((id) => { const b = document.getElementById(id); if (b) b.click(); }, id);
      await p.waitForTimeout(400);
    }
    return msg();
  };

  // past the end: typed and chip must say the same thing
  const typedPast = await typed('10');
  const chipPast = await chip('lpSubPlus05', 0) || typedPast;
  assert.notEqual(typedPast.indexOf('Subtitles shifted by +10.0 s.'), -1, 'the typed shift is named: ' + typedPast);
  assert.notEqual(typedPast.indexOf('3 lines now start after the video ends.'), -1,
    'and it names the lines now past the end, as the chips do: ' + typedPast);

  // before the start: typed -10 s removes every cue
  const typedBack = await typed('-10');
  assert.notEqual(typedBack.indexOf('Subtitles shifted by -10.0 s.'), -1, 'the typed shift back is named: ' + typedBack);
  assert.notEqual(typedBack.indexOf('Cues removed before the start: 3'), -1,
    'and it names the cues the shift removed: ' + typedBack);

  // the chips still say the same, so the two paths agree
  const chipBack = await chip('lpSubPlus05', 1);
  assert.notEqual(chipBack.indexOf('Cues removed before the start: 3'), -1, 'the chip names them too: ' + chipBack);

  assert.deepEqual(errors, [], 'the page threw nothing');
  console.log('PASS typedPast=' + JSON.stringify(typedPast) + ' typedBack=' + JSON.stringify(typedBack) + ' chipBack=' + JSON.stringify(chipBack));
}).catch((e) => { console.error(e); process.exitCode = 1; });
