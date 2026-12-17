// Round 9182: the caption size saved by the local chips survives a reload.
//
// The size of the app's own subtitle line was stored twice - prefs.subSize329, written by the row's
// "Own subtitle size" chip, and vp-lp.v1's ccSize, written by the Small / Medium / Large chips under
// the local file's subtitle row - and each control wrote only its own copy. On every load the local
// block painted its copy and then the load event pushed the row's copy over it, so a person who chose
// Large under the local row came back to a Medium line with the Large chip still pressed. Measured on
// the commit before this one: 26px before the reload, 20px after, chip still pressed.
//
// The size is one fact now. Both controls write it, both rows paint from it, and the second copy in
// vp-lp.v1 is only a mirror so a backup still carries the size.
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
  const pressed = (name) => p.evaluate((n) => {
    const b = Array.from(document.querySelectorAll('#lpSubSizes .chip')).find((c) => (c.dataset.value === n));
    return b ? b.getAttribute('aria-pressed') : null;
  }, name);

  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#lpSubSizes .chip')).find((c) => c.dataset.value === 'l');
    if (b) b.click();
  });
  await p.waitForTimeout(300);
  const large = await size();
  const medium = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#lpSubSizes .chip')).find((c) => c.dataset.value === 'm');
    if (!b) return null;
    b.click();
    return null;
  });
  void medium;
  await p.waitForTimeout(300);
  const backToMedium = await size();
  await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#lpSubSizes .chip')).find((c) => c.dataset.value === 'l');
    if (b) b.click();
  });
  await p.waitForTimeout(300);
  assert.ok(large > backToMedium + 1, 'Large is bigger than Medium on this line (' + backToMedium + ' -> ' + large + ')');

  await boot();
  await loadOwn(p);
  const after = await size();
  assert.ok(Math.abs(after - large) < 1, 'the saved size survives a reload (' + large + ' -> ' + after + ')');
  assert.equal(await pressed('l'), 'true', 'the Large chip is still the pressed one');
  const rowChip = await p.evaluate(() => document.getElementById('subSizeBtn329').textContent);
  assert.ok(/Large/.test(rowChip), 'the row chip reads the same size (' + rowChip + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the caption size saved by the local chips survives a reload');
}).catch((e) => { console.error(e); process.exitCode = 1; });
