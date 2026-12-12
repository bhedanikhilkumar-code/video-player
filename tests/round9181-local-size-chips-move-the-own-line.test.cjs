// Round 9181: the local block's own size chips size the app's own subtitle line.
//
// Under the local file's subtitle row, Small / Medium / Large set root classes that style video::cue -
// the browser's rendering of a <track>. The app draws its own line in #subOv314, so on a device file the
// chips changed their pressed state and the line stayed at 20px. Measured on the commit before this one:
// 20px for all three chips.
//
// Both size controls - these chips and the YouTube row's own-size chip - hand their choice to one owner,
// so the overlay's font size still has a single writer and the last choice made is what shows.
const assert = require('node:assert/strict');
const path = require('node:path');

async function loadOwn(p) {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(300);
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await loadOwn(p);
  const size = () => p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('subOv314')).fontSize));
  const chip = (name) => p.evaluate((n) => {
    const b = Array.from(document.querySelectorAll('#lpSubSizes .chip')).find((c) => (c.dataset.value === n));
    if (b) b.click();
  }, name);

  await chip('m'); await p.waitForTimeout(300);
  const medium = await size();
  await chip('l'); await p.waitForTimeout(300);
  const large = await size();
  assert.ok(large > medium + 1, 'Large grows the own line (' + medium + ' -> ' + large + ')');

  await chip('s'); await p.waitForTimeout(300);
  const small = await size();
  assert.ok(small < medium - 1, 'Small shrinks it (' + medium + ' -> ' + small + ')');

  await chip('m'); await p.waitForTimeout(300);
  assert.ok(Math.abs((await size()) - medium) < 0.6, 'Medium puts it back (' + medium + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the local size chips size the app\'s own subtitle line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
