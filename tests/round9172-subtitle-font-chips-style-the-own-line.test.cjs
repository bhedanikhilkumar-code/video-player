// Round 9172: the subtitle font chips style the app's own subtitle line, not only the track's cues.
//
// The "Subtitle font" row offers Default / Serif / Rounded / Monospace, and its stylesheet only ever
// named video::cue - the browser's rendering of a <track>. An own subtitle file is drawn in #subOv314,
// which the page font styles, so on a file loaded from this device every chip changed its pressed state
// and left the line in the same font. Measured on the commit before this one: all four states read
// "-apple-system, BlinkMacSystemFont, ...".
const assert = require('node:assert/strict');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(400);

  const font = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    if (!ov || ov.hidden) return null;
    return getComputedStyle(ov).fontFamily;
  });
  const chip = (i) => p.evaluate((i) => document.querySelectorAll('#lpSubFont356 button')[i].click(), i);

  const base = await font();
  assert.ok(base, 'the own line is on screen');

  await chip(1);
  await p.waitForTimeout(300);
  const serif = await font();
  assert.ok(/Georgia/i.test(serif), 'Serif reaches the own line (' + serif + ')');

  await chip(3);
  await p.waitForTimeout(300);
  const mono = await font();
  assert.ok(/mono/i.test(mono), 'Monospace reaches the own line (' + mono + ')');

  await chip(0);
  await p.waitForTimeout(300);
  const back = await font();
  assert.ok(!/Georgia|mono/i.test(back), 'Default puts the page font back (' + back + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the subtitle font chips style the app\'s own subtitle line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
