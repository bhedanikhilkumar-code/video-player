// Round 9161: the chip that turns the app's own subtitles on and off had no entry in the feature finder.
//
// The finder carries 49 subtitle and caption entries - the look, the file, the size, the position, the
// search box - and not the switch. A reader whose own subtitle line is covering the picture searches
// "own subtitles", gets three rows about looks and files, and never reaches the one control that makes
// the line go away.
//
// The pin checks the finder names the chip and that the chip still does what the entry promises, so a
// row pointing at a dead control cannot pass by existing.
// Mutation check: drop the entry and the first assertion goes red.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const row = /\[\s*"Own subtitles on or off"\s*,\s*"[^"]*"\s*,\s*"#subOff314"\s*\]/.exec(src);
assert.ok(row, 'the feature finder has a row that points at the own-subtitles switch');
assert.ok(/own subtitles/i.test(row[0]) && /hide|show|toggle|switch/i.test(row[0]), 'and its words are the ones someone would type: ' + row[0].slice(0, 120));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(900);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 1; v.pause(); });
  await p.waitForTimeout(400);
  const state = () => p.evaluate(() => {
    const chip = document.getElementById('subOff314'), ov = document.getElementById('subOv314');
    return { chip: chip ? chip.textContent.trim() : null, hidden: ov ? ov.hidden : null, rects: ov ? ov.getClientRects().length : -1 };
  });
  const before = await state();
  assert.ok(/on/i.test(before.chip || ''), 'the chip starts saying the line is on: ' + JSON.stringify(before.chip));
  assert.ok(before.hidden === false, 'and the line is on screen: ' + JSON.stringify(before));
  await p.evaluate(() => document.getElementById('subOff314').click());
  await p.waitForTimeout(400);
  const after = await state();
  assert.ok(/off/i.test(after.chip || ''), 'the chip the finder points at turns the line off: ' + JSON.stringify(after.chip));
  assert.ok(after.hidden === true, 'and the line leaves the screen: ' + JSON.stringify(after));
  assert.deepEqual(errors, []);
  console.log('PASS the own-subtitles switch is in the feature finder, and it still turns the line on and off');
}).catch((e) => { console.error(e); process.exitCode = 1; });
