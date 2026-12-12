// Round 9173, retargeted by 9190: the background chips set the class that styles this row's line.
//
// Same correction as 9172: this row's subtitle file is drawn by the browser from a real <track>, and
// these chips style it through a root class matched by a video::cue rule. The overlay styling added in
// 9173 serves the YouTube row's picker (#subFile314) and is kept.
//
// The painted cue is unmeasured here - getComputedStyle(video, '::cue') returns identical values for
// every class - so this asserts the class and its rule, and a pixel probe is queued for the paint.
const assert = require('node:assert/strict');
const path = require('node:path');

const cueRule = (p, cls, prop) => p.evaluate(([c, pr]) => {
  for (const sheet of Array.from(document.styleSheets)) {
    let rules; try { rules = Array.from(sheet.cssRules || []); } catch (e) { continue; }
    for (const r of rules) {
      if (!r.selectorText || !r.style) continue;
      if (r.selectorText.indexOf('.' + c) < 0 || r.selectorText.indexOf('video::cue') < 0) continue;
      const v = r.style.getPropertyValue(pr);
      if (v) return v;
    }
  }
  return null;
}, [cls, prop]);

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round9152-three-lines.vtt'));
  await p.waitForTimeout(900);

  const pick = async (v) => {
    await p.evaluate((val) => {
      const b = Array.from(document.querySelectorAll('#lpSubBgs .chip')).find((c) => c.dataset.value === val);
      if (b) b.click();
    }, v);
    await p.waitForTimeout(400);
  };
  const rootHas = (cls) => p.evaluate((c) => document.documentElement.classList.contains(c), cls);

  await pick('solid');
  assert.ok(await rootHas('lp-bg-solid'), 'Solid black puts its class on the root');
  const solid = await cueRule(p, 'lp-bg-solid', 'background');
  assert.ok(/rgb\(0, 0, 0\)|#000/.test(solid || ''), 'and its rule paints a black box (' + solid + ')');

  await pick('none');
  assert.ok(await rootHas('lp-bg-none'), 'Outline only puts its class on the root');
  const none = await cueRule(p, 'lp-bg-none', 'background');
  assert.ok(/transparent/.test(none || ''), 'and its rule drops the box (' + none + ')');

  await pick('');
  assert.ok(!(await rootHas('lp-bg-none')) && !(await rootHas('lp-bg-solid')), 'Shaded takes both classes off');

  assert.deepEqual(errors, []);
  console.log('PASS the background chips set the class that styles this row\'s line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
