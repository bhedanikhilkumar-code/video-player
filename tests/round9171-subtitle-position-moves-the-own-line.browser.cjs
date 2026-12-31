// Round 9171, retargeted by 9190: the position chips move this row's line through the track's cues.
//
// The line this row's subtitle file is drawn by is the browser's rendering of the <track> the picker
// attaches, not the app's own overlay (#subOv314). The overlay serves the YouTube row's picker
// (#subFile314), and round 9171 added styling for it there, which is kept. What the chips do for THIS
// row is set cue.line, so that is what this pin asserts.
//
// The painted cue cannot be measured in this harness: the caption is drawn by the browser and never
// appears in the DOM, and getComputedStyle(video, '::cue') returns the same values for every cue class.
// A pixel probe over a screenshot is queued to settle the painted result; until it exists, this pin
// covers the property the code drives, not the pixels.
const assert = require('node:assert/strict');
const path = require('node:path');

async function loadOwn(p) {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.locator('#lpSubFile').setInputFiles(path.join(__dirname, 'round9152-three-lines.vtt'));
  await p.waitForTimeout(900);
}

const cueLine = (p) => p.evaluate(() => {
  const tr = document.getElementById('lpVideo').querySelector('track');
  const t = tr && tr.track;
  return t && t.cues && t.cues.length ? t.cues[0].line : null;
});
const chip = async (p, value) => {
  await p.evaluate((v) => {
    const b = Array.from(document.querySelectorAll('#lpSubPos356 .chip')).find((c) => c.dataset.value === v);
    if (b) b.click();
  }, value);
  await p.waitForTimeout(400);
};

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await loadOwn(p);
  assert.equal(await cueLine(p), 'auto', 'the default leaves the cue where the browser puts it');

  await chip(p, 'up');
  assert.equal(await cueLine(p), -4, 'Raised moves the cue up the frame');
  await chip(p, 'top');
  assert.equal(await cueLine(p), -8, 'High moves it further');
  await chip(p, '');
  assert.equal(await cueLine(p), 'auto', 'Default puts it back');

  const pressed = await p.evaluate(() => Array.from(document.querySelectorAll('#lpSubPos356 .chip'))
    .filter((c) => c.getAttribute('aria-pressed') === 'true').map((c) => c.dataset.value));
  assert.deepEqual(pressed, [''], 'and the Default chip is the pressed one');

  assert.deepEqual(errors, []);
  console.log('PASS the position chips move this row\'s line through cue.line');
}).catch((e) => { console.error(e); process.exitCode = 1; });
