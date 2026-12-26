// Round 9683 (w2): a subtitle file whose timing line was typed with a single arrow - "00:00:01,000 -> 00:00:03,000",
// which happens when a file is retyped or a ">" is lost in an edit - had that cue dropped by both surfaces and named
// by only one. The transcript reader said "Skipped 1 subtitle line"; the own-subtitle row said "Subtitles loaded: x (2
// lines)" and nothing else. A typo like this usually sits in the first cue, and that row only counted a timing-less
// paragraph once it had already seen a cue, so the first block was never counted at all.
//
// The fixtures are realistic hand-edited files: the broken arrow in the first block (round9683-onearrow.srt) and in
// the middle of a file with a WEBVTT header (round9683-onearrow-middle.vtt). The two neighbours are pinned too - a
// stray paragraph is still "had no timing", and an .ass file's own header is not a lost caption.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });

  const openPlayer = async () => {
    await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
    await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });
  };
  const ownRow = async (file) => {
    await p.locator('#subFile314').setInputFiles(path.join(__dirname, file));
    await p.waitForTimeout(1000);
    return p.evaluate(() => (document.getElementById('subMsg314').textContent || '').replace(/\s+/g, ' ').trim());
  };

  await openPlayer();

  const first = await ownRow('round9683-onearrow.srt');
  assert.match(first, /1 line had a timing that could not be read\./, 'a broken arrow in the first cue is named (' + first + ')');
  assert.match(first, /\(2 lines\)/, 'and the two cues that did load are still counted (' + first + ')');

  const middle = await ownRow('round9683-onearrow-middle.vtt');
  assert.match(middle, /1 line had a timing that could not be read\./, 'the same typo in the middle of a .vtt is named (' + middle + ')');

  // A stray paragraph is still the other sentence - the two faults are not merged into one.
  const stray = await ownRow('round9677-blankline.vtt');
  assert.match(stray, /1 line had no timing and was left out\./, 'a stray paragraph still says it had no timing (' + stray + ')');
  assert.ok(!/could not be read/.test(stray), 'and is not called a broken timing (' + stray + ')');

  // An .ass file's [Script Info] and Format lines are not lost captions, and its header still is not counted.
  const ass = await ownRow('round9676-realistic.ass');
  assert.match(ass, /\(3 lines\)/, 'the .ass file loads its three cues (' + ass + ')');
  assert.ok(!/could not be read|no timing|could not be used/.test(ass), 'and the row invents no lost line for its header (' + ass + ')');

  // The reader already named the lost line; this is the surface that was silent, so both now agree there is one.
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9683-onearrow.srt'));
  await p.waitForTimeout(900);
  const reader = await p.evaluate(() => ({
    rows: [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).length,
    notice: (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim()
  }));
  assert.equal(reader.rows, 2, 'the reader keeps the two readable cues (' + reader.rows + ')');
  assert.match(reader.notice, /Skipped 1 subtitle line/, 'and says one line was skipped (' + reader.notice + ')');

  // The new sentence is translated: a Hindi page reads it in Hindi, with no English left in it.
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'), { lang: 'hi' })));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await openPlayer();
  const hi = await ownRow('round9683-onearrow.srt');
  assert.match(hi, /टाइमिंग पढ़ा नहीं जा सका/, 'on a Hindi page the sentence is in Hindi (' + hi + ')');
  assert.ok(!/could not be read/.test(hi), 'with no English left in it (' + hi + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a single-arrow timing line is named as unreadable by the own row, wherever in the file it sits');
}).catch((e) => { console.error(e); process.exitCode = 1; });
