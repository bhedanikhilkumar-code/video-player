// Round 9676 (w2): the reader's file input offers .ass and .ssa, and the reader could read neither - a person who
// picked one was told "No readable subtitle lines found in lecture.ass. No file is open." The own-subtitle row
// next to it already converted ASS with assToVtt, so the reader converts the same way now and parses the result
// through its own parser. Same class as round 9675's .lrc: a format the picker promises and nothing reads.
//
// The file is a real one: a Script Info block, a styles block, an [Events] block with the Dialogue lines, italic
// override codes, a \N line break inside a cue, and a positioning code.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });

  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9676-realistic.ass'));
  await p.waitForTimeout(1200);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()));
  const notice = await p.evaluate(() => (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim());
  assert.equal(rows.length, 3, 'the ASS file reads as three cues (' + JSON.stringify(rows) + ')');
  assert.ok(/0:01\s+Welcome to lecture three\./.test(rows[0]), 'the italic codes are gone and the words are there (' + JSON.stringify(rows[0]) + ')');
  assert.ok(/A second line with a break/.test(rows[1]), 'a \\N line break reads as a space between the words (' + JSON.stringify(rows[1]) + ')');
  assert.ok(!/\\an8|\\i1/.test(rows.join(' ')), 'no override code is left in any cue (' + JSON.stringify(rows) + ')');
  assert.ok(!/Skipped|No readable/.test(notice), 'and the reader does not report lines it did not skip (' + JSON.stringify(notice) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS an .ass file loads in the reader, with its codes stripped and no false "skipped" count');
}).catch((e) => { console.error(e); process.exitCode = 1; });
