// Round 9172, retargeted by 9190: the font chips set the class that styles this row's line.
//
// This row's subtitle file is drawn by the browser from a real <track>, and the chips style it with a
// root class matched by a video::cue rule. Round 9172's comment said an own subtitle file has no track
// and is drawn in the app's overlay (#subOv314); that is true of the YouTube row's picker (#subFile314),
// which the overlay styling serves and which is kept.
//
// The painted cue cannot be measured here - the caption never appears in the DOM, and
// getComputedStyle(video, '::cue') returns identical values for every class - so this pin asserts the
// root class and the rule that class matches, and says so. A pixel probe is queued for the paint.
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
      const b = Array.from(document.querySelectorAll('#lpSubFont356 .chip')).find((c) => c.dataset.value === val);
      if (b) b.click();
    }, v);
    await p.waitForTimeout(400);
  };
  const rootHas = (cls) => p.evaluate((c) => document.documentElement.classList.contains(c), cls);

  await pick('serif');
  assert.ok(await rootHas('lp-ff-serif'), 'Serif puts its class on the root');
  const serif = await cueRule(p, 'lp-ff-serif', 'font-family');
  assert.ok(/Georgia/.test(serif || ''), 'and a video::cue rule for that class sets a serif family (' + serif + ')');

  await pick('mono');
  assert.ok(await rootHas('lp-ff-mono'), 'Mono puts its class on the root');
  const mono = await cueRule(p, 'lp-ff-mono', 'font-family');
  assert.ok(/monospace/.test(mono || ''), 'and its rule sets a monospace family (' + mono + ')');

  await pick('');
  assert.ok(!(await rootHas('lp-ff-mono')), 'Default takes the class off again');

  assert.deepEqual(errors, []);
  console.log('PASS the font chips set the class that styles this row\'s line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
