// Round 9678 (w2): the pickers are a claim. Two of them had already been false tonight (.lrc and the reader's
// .ass gap), so every format the file inputs offer was walked against what actually reads it:
//
//   the transcript reader offers  .srt .vtt text/vtt text/plain
//   the own-subtitle row offers   .srt .vtt .ass .ssa .lrc text/plain
//   the local player's row offers .srt .vtt .ass .ssa .lrc text/vtt
//
// .srt and .vtt are covered by 9671, 9674 and 9675; .lrc by 9675; .ass by 9676. This covers the rest - .ssa, a
// plain .txt carrying subtitle text - and the one case where the two surfaces described the same file differently.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });

  const reader = async (file) => {
    await p.locator('#trFile261').setInputFiles(path.join(__dirname, file));
    await p.waitForTimeout(1000);
    return {
      rows: await p.evaluate(() => [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim())),
      notice: await p.evaluate(() => (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim())
    };
  };
  const own = async (file) => {
    await p.locator('#subFile314').setInputFiles(path.join(__dirname, file));
    await p.waitForTimeout(900);
    return p.evaluate(() => (document.getElementById('subMsg314').textContent || '').replace(/\s+/g, ' ').trim());
  };

  // .ssa - a classic SSA file, whose Dialogue lines carry an extra "Marked=" field that ASS does not have.
  const ssa = await reader('round9677-classic.ssa');
  assert.equal(ssa.rows.length, 2, 'an .ssa file reads as two cues in the reader (' + JSON.stringify(ssa.rows) + ')');
  assert.ok(/0:01\s+Hello from an SSA file/.test(ssa.rows[0]), 'with the right words and time (' + JSON.stringify(ssa.rows[0]) + ')');
  const ssaOwn = await own('round9677-classic.ssa');
  assert.match(ssaOwn, /2 lines/, 'and the own-subtitle row takes the same two lines (' + ssaOwn + ')');
  assert.ok(!/had no timing|Skipped/.test(ssaOwn), 'with no invented count for the file header it read (' + ssaOwn + ')');

  // A plain .txt carrying subtitle text - both readers offer text/plain.
  const txt = await reader('round9677-plain.txt');
  assert.equal(txt.rows.length, 1, 'a .txt with subtitle text inside reads in the reader (' + JSON.stringify(txt.rows) + ')');
  assert.match(await own('round9677-plain.txt'), /1 line/, 'and in the own-subtitle row');

  // A cue whose text carries a blank line: the spec says the blank line ends the cue, so the tail is not part of
  // any cue. Both surfaces now say so, in their own words, instead of one of them saying nothing.
  const blank = await reader('round9677-blankline.vtt');
  assert.equal(blank.rows.length, 2, 'the file still reads as its two real cues (' + JSON.stringify(blank.rows) + ')');
  assert.match(blank.notice, /Skipped 1 subtitle line/, 'the reader says one line was skipped (' + blank.notice + ')');
  const blankOwn = await own('round9677-blankline.vtt');
  assert.match(blankOwn, /1 line had no timing and was left out/, 'and the own-subtitle row says the same fact in its own words (' + blankOwn + ')');

  assert.deepEqual(errors, []);
  console.log('PASS .ssa and .txt are read by both surfaces, and the dropped tail of a cue is reported by both');
}).catch((e) => { console.error(e); process.exitCode = 1; });
