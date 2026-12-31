// Round 9181, retargeted by 9190: the local size chips set the class that styles this row's line.
//
// This row's subtitle file is drawn by the browser from a real <track>, so Small / Medium / Large reach
// it through the root lp-cc-* classes. The overlay write added in 9181 - one owner for the overlay's
// font size, which is the line for the YouTube row's picker - is kept; it is not what this row shows.
//
// The painted cue is unmeasured here: getComputedStyle(video, '::cue') returned the same 15px for
// lp-cc-s, lp-cc-m and lp-cc-l, so it does not resolve class-scoped cue rules and a pin written against
// it would pass on all three. This asserts the class and the rule it matches. A pixel probe over a
// screenshot is queued to settle the painted height.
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
      const b = Array.from(document.querySelectorAll('#lpSubSizes .chip')).find((c) => c.dataset.value === val);
      if (b) b.click();
    }, v);
    await p.waitForTimeout(400);
  };
  const rootHas = (cls) => p.evaluate((c) => document.documentElement.classList.contains(c), cls);

  await pick('l');
  assert.ok(await rootHas('lp-cc-l'), 'Large puts its class on the root');
  const large = await cueRule(p, 'lp-cc-l', 'font-size');
  assert.ok(large, 'and a video::cue rule for that class sets a size (' + large + ')');

  await pick('s');
  assert.ok(await rootHas('lp-cc-s'), 'Small puts its class on the root');
  const small = await cueRule(p, 'lp-cc-s', 'font-size');
  assert.ok(small && small !== large, 'and its rule sets a different size (' + small + ' vs ' + large + ')');

  await pick('m');
  assert.ok(await rootHas('lp-cc-m'), 'Medium puts its class on the root');
  const medium = await cueRule(p, 'lp-cc-m', 'font-size');
  assert.ok(medium && medium !== large && medium !== small, 'and its rule is a third size (' + medium + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the local size chips set the class that styles this row\'s line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
