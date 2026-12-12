// Round 9173: the subtitle background chips style the app's own subtitle line.
//
// The "Subtitle background" row offers Shaded / Outline only / Solid black, applied as root classes that
// style video::cue - the browser's rendering of a <track>. An own subtitle file is drawn in #subOv314,
// so on a device file all three chips changed their pressed state and left the line's background at
// rgba(10,10,18,.62). Measured on the commit before this one: the same colour for all three states.
//
// Third row in this block with the same fault (9171 position, 9172 font), so this pin also lists every
// ::cue rule and requires each to be either own-file aware or declared track-only with a reason.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
// Rules that only ever style the browser's own cue rendering, with the reason each is allowed to.
const TRACK_ONLY = {
  'lp-cc-s': 'the community caption size chips size the track captions, not the own line',
  'lp-cc-m': 'the community caption size chips size the track captions, not the own line',
  'lp-cc-l': 'the community caption size chips size the track captions, not the own line',
};
const cueClasses = Array.from(new Set(Array.from(src.matchAll(/:root\.(lp-[a-z0-9-]+)\s+video::cue/g), (m) => m[1])));
assert.ok(cueClasses.length >= 5, 'the ::cue rules were read (' + cueClasses.length + ')');
const undeclared = cueClasses.filter((c) => !(c in TRACK_ONLY) && !new RegExp('subOv314[\\s\\S]{0,600}' + c, 'g').test(src) && !new RegExp(c + '[\\s\\S]{0,900}subOv314').test(src));
assert.deepEqual(undeclared, [], 'root classes that style only the track while their row sits under the own-subtitle controls: ' + JSON.stringify(undeclared));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#subFile314').setInputFiles(path.join(__dirname, 'round6010-hindi.vtt'));
  await p.waitForTimeout(800);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.waitForTimeout(400);

  const look = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    if (!ov || ov.hidden) return null;
    const cs = getComputedStyle(ov);
    return { bg: cs.backgroundColor, shadow: cs.textShadow };
  });
  const chip = (i) => p.evaluate((i) => document.querySelectorAll('#lpSubBgs button')[i].click(), i);

  const base = await look();
  assert.ok(base, 'the own line is on screen');

  await chip(1);
  await p.waitForTimeout(300);
  const outline = await look();
  assert.ok(/rgba\(0, 0, 0, 0\)|transparent/.test(outline.bg), 'Outline only clears the box on the own line (' + outline.bg + ')');

  await chip(2);
  await p.waitForTimeout(300);
  const solid = await look();
  assert.ok(/rgb\(0, 0, 0\)/.test(solid.bg) && solid.bg !== outline.bg, 'Solid black paints the box on the own line (' + solid.bg + ')');

  await chip(0);
  await p.waitForTimeout(300);
  const back = await look();
  assert.equal(back.bg, base.bg, 'Shaded puts the box back (' + back.bg + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the subtitle background chips style the app\'s own subtitle line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
