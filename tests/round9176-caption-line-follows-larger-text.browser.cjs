// Round 9176: the app's own subtitle line grows with the "Larger text" setting.
//
// "Larger text" raises the page's labels and hints, and it stopped at the caption line - the one text a
// reader with low vision is most likely to need bigger. The line has its own size control (Small /
// Medium / Large), so the setting scales whatever that control chose rather than replacing it, and one
// function owns the write so the two settings cannot fight over the same style (the fault 9174 fixed
// for the line's place).
//
// Measured on the commit before this one: 20px at Medium with the setting on, the same as with it off.
const assert = require('node:assert/strict');
const path = require('node:path');

async function loadOwn(p) {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(300);
}

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await loadOwn(p);
  const size = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    return { px: parseFloat(getComputedStyle(ov).fontSize), big: document.documentElement.classList.contains('big-text') };
  });

  for (const [name, index] of [['Medium', 1], ['Small', 0], ['Large', 2]]) {
    // The chip cycles Small -> Large -> Medium, so set the wanted size by cycling until it reads.
    for (let i = 0; i < 3; i++) {
      const reads = await p.evaluate(() => (document.getElementById('subSizeBtn329') || {}).textContent || '');
      if (reads.indexOf(name) >= 0) break;
      await p.evaluate(() => document.getElementById('subSizeBtn329').click());
      await p.waitForTimeout(200);
    }
    await p.waitForTimeout(200);
    const off = await size();
    await p.evaluate(() => document.getElementById('a11yBig').click());
    await p.waitForTimeout(400);
    const on = await size();
    assert.ok(on.big, 'Larger text is on');
    assert.ok(on.px > off.px + 1, name + ': the caption line grows with Larger text (' + off.px + ' -> ' + on.px + ')');
    await p.evaluate(() => document.getElementById('a11yBig').click());
    await p.waitForTimeout(300);
    const back = await size();
    assert.ok(Math.abs(back.px - off.px) < 0.6, name + ': turning it off restores the chosen size (' + off.px + ' -> ' + back.px + ')');
  }

  assert.deepEqual(errors, []);
  console.log('PASS the caption line grows with Larger text at every size, and keeps the chosen size when it is off');
}).catch((e) => { console.error(e); process.exitCode = 1; });
