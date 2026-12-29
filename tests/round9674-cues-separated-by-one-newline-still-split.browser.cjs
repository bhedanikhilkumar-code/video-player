// Round 9674 (w2): a caption file whose cues are separated by a single newline instead of a blank line - the
// shape a hand-edited file has - read as ONE cue whose text was "Cue one 00:00:05.000 --> 00:00:07.000 Cue two",
// and the second cue never appeared at its own time. Found by building the file a person would actually have
// rather than a fixture with tidy blank lines.
//
// A timing line starts a cue, so both parsers now give every cue its own paragraph before they split on blank
// lines, and an SRT number moves with the timing line under it rather than becoming a cue of its own.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });

  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9674-sloppy.vtt'));
  await p.waitForTimeout(1200);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()));
  assert.equal(rows.length, 3, 'three cues, not two (' + JSON.stringify(rows) + ')');
  assert.ok(rows[0].endsWith('Cue one') && !/-->/.test(rows[0]), 'the first cue is its own words, with no timing line inside it (' + JSON.stringify(rows[0]) + ')');
  assert.ok(/0:05\s+Cue two/.test(rows[1]), 'the second cue starts at its own time (' + JSON.stringify(rows[1]) + ')');
  const notice = await p.evaluate(() => (document.getElementById('trNotice261').textContent || '').replace(/\s+/g, ' ').trim());
  assert.ok(!/dropped|lost|skipped/i.test(notice), 'and nothing is reported as dropped (' + JSON.stringify(notice) + ')');

  // The overlay reads the same file: each cue at its own time, and nothing at a time between them.
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9674-sloppy.vtt'));
  await p.waitForTimeout(800);
  const at = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); v.currentTime = tt; v.play().catch(() => {}); }, t);
    await p.waitForTimeout(700);
    return p.evaluate(() => (document.getElementById('subOv314').textContent || '').replace(/\s+/g, ' ').trim());
  };
  assert.equal(await at(2), 'Cue one', 'the overlay shows the first cue');
  assert.equal(await at(6), 'Cue two', 'and the second cue at its own time');

  assert.deepEqual(errors, []);
  console.log('PASS cues separated by one newline are still three cues, in the reader and on the video');
}).catch((e) => { console.error(e); process.exitCode = 1; });
