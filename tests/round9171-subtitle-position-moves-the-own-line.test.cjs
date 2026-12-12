// Round 9171: the subtitle position chips move the app's own subtitle line, not only a <track>.
//
// The "Subtitle position" row sits under the own-subtitle controls and offers Default / Raised / High.
// It only ever wrote cue.line on a <track>, and an own subtitle file has no track - it is drawn in
// #subOv314 - so on a file loaded from this device, two of the three chips changed their pressed state
// and moved nothing. Measured on the commit before this one: the line sat at bottom 31px for all three.
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(500);

  const line = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    if (!ov) return null;
    const r = ov.getBoundingClientRect();
    return { hidden: ov.hidden, bottom: Math.round(parseFloat(getComputedStyle(ov).bottom) || 0), rectBottom: Math.round(r.bottom), height: Math.round(r.height) };
  });
  const chip = (i) => p.evaluate((i) => document.querySelectorAll('#lpSubPos356 button')[i].click(), i);

  const base = await line();
  assert.ok(base && !base.hidden && base.height > 0, 'the own line is on screen: ' + JSON.stringify(base));

  await chip(1);
  await p.waitForTimeout(350);
  const raised = await line();
  assert.ok(raised.bottom > base.bottom + 10, 'Raised moves the own line up (bottom ' + base.bottom + ' -> ' + raised.bottom + ')');

  await chip(2);
  await p.waitForTimeout(350);
  const high = await line();
  assert.ok(high.bottom > raised.bottom + 10, 'High moves it up further (bottom ' + raised.bottom + ' -> ' + high.bottom + ')');

  await chip(0);
  await p.waitForTimeout(350);
  const back = await line();
  assert.ok(Math.abs(back.bottom - base.bottom) <= 1, 'Default puts it back (bottom ' + high.bottom + ' -> ' + back.bottom + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the subtitle position chips move the app\'s own subtitle line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
