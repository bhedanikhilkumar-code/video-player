// Round 9671 (w2): a realistic subtitle file - tags, an overlapping cue, a 200 ms cue, a cue that runs past the
// end of the video, and an ASS positioning code - walked through the reader and the own-subtitle overlay.
//
// The defect it found: the reader stripped <i> and every other known tag but left "{\an8}" in the text, so a cue
// that positions itself at the top of the screen read "{\an8}Positioned line" in the transcript list. The
// own-subtitle parser had the opposite fault - it stripped every brace pair, so a caption convention that is
// content, "{laughs}", was thrown away there. Both now strip only ASS override codes, which start with a
// backslash, and keep braces that are words.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 900 });
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { if (!d.open) d.open = true; }); const t = document.getElementById('trTarget261'); t.value = 'local'; t.dispatchEvent(new Event('change')); });
  await p.locator('#lpFile').setInputFiles(path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc; }, null, { timeout: 20000 });

  // The reader.
  await p.locator('#trFile261').setInputFiles(path.join(__dirname, 'round9671-realistic.srt'));
  await p.waitForTimeout(1200);
  const rows = await p.evaluate(() => [...document.querySelectorAll('#trLines261 .chip')].filter((b) => !b.hidden).map((b) => (b.textContent || '').replace(/\s+/g, ' ').trim()));
  assert.equal(rows.length, 6, 'every cue is in the reader, including the overlapping one and the short one (' + rows.length + ')');
  const joined = rows.join(' | ');
  assert.ok(!joined.includes('{\\an8}'), 'the positioning code is gone from the text (' + joined + ')');
  assert.ok(joined.includes('Positioned line'), 'and the words it sat in front of are still there');
  assert.ok(joined.includes('{laughs} that was funny'), 'a brace pair that is content is kept (' + joined + ')');
  assert.ok(joined.includes('Hello there'), 'a known tag is stripped as before');
  assert.ok(joined.includes('A cue that runs past the end of the video'), 'and the cue past the end is read, not dropped');

  // The own-subtitle overlay, same file: the same two rules.
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round9671-realistic.srt'));
  await p.waitForTimeout(900);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 10.4; v.play().catch(() => {}); });
  await p.waitForTimeout(900);
  const ov = await p.evaluate(() => (document.getElementById('subOv314').textContent || '').replace(/\s+/g, ' ').trim());
  assert.equal(ov, '{laughs} that was funny', 'the overlay keeps the braces that are words (' + JSON.stringify(ov) + ')');
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 7; v.play().catch(() => {}); });
  await p.waitForTimeout(900);
  const ov2 = await p.evaluate(() => (document.getElementById('subOv314').textContent || '').replace(/\s+/g, ' ').trim());
  assert.equal(ov2, 'Positioned line', 'and drops the positioning code (' + JSON.stringify(ov2) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a realistic subtitle file reads clean in the reader and in the overlay');
}).catch((e) => { console.error(e); process.exitCode = 1; });
