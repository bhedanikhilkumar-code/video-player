// Run with: node tests/round12952-lane13-the-pad-draws-its-tap-zones.test.cjs
//
// Round 12952 (lane 13): the gesture pad is a row of labels inside a dashed box, so where you can double-tap to skip is
// wherever the words happen to sit. The tap zones are the outer thirds in the code; they are drawn now, with the middle
// third left open because that one plays and pauses. Measured on the landed tree: the pad has no zone surfaces at all.
const assert = require('node:assert/strict');
process.chdir(require('node:path').join(__dirname, '..'));
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const thrown = [];
  p.on('pageerror', (e) => thrown.push(String(e.message).split('\n')[0].slice(0, 160)));
  await p.setViewportSize({ width: 1280, height: 900 });
  await boot();
  await p.waitForTimeout(1500);
  await fake.install(p);
  await p.evaluate(() => { const i = document.querySelector('#url, #linkInput, input[type="url"]'); i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; i.dispatchEvent(new Event('input', { bubbles: true })); });
  await p.locator('#loadBtn').first().click();
  await fake.waitForCommand(p, 'setVolume', 20000);
  await p.waitForTimeout(1200);

  const read = () => p.evaluate(() => {
    const pad = document.getElementById('gesturePad');
    const r = pad.getBoundingClientRect();
    const before = getComputedStyle(pad, '::before'), after = getComputedStyle(pad, '::after');
    const half = pad.querySelector('.gp-half');
    return { padW: Math.round(r.width), padH: Math.round(r.height),
      beforeContent: before.content, beforeW: before.width, beforeBg: before.backgroundImage.slice(0, 40), beforeLeft: before.left,
      afterContent: after.content, afterRight: after.right,
      halfZ: half ? getComputedStyle(half).zIndex : '', halfPos: half ? getComputedStyle(half).position : '' };
  });

  const before = await read();
  assert.ok(before.padW > 300, 'premise: the pad is on screen and wide: ' + before.padW + 'px');
  assert.notEqual(before.beforeContent, 'none', 'the pad draws its left tap zone: content ' + before.beforeContent);
  assert.notEqual(before.afterContent, 'none', 'and its right tap zone: content ' + before.afterContent);
  assert.ok(/gradient/.test(before.beforeBg), 'the zone is a surface, not an outline: ' + before.beforeBg);
  // Round 13141 (w2): this restated a rule from before the pad's panels became halves. The stylesheet draws each zone
  // as width: calc(50% - 12px) with the panel 8 px in from its edge (app-1, round 12956's #r12956-gp-zones), and the
  // double-tap boundary the app uses is the pad's own half (app-1:13705). The guard asks the stylesheet's rule, not 35%.
  const wantW = before.padW * 0.5 - 12;
  const gotW = parseFloat(before.beforeW);
  assert.ok(Math.abs(gotW - wantW) <= 2, 'and it is the half the stylesheet draws (calc(50% - 12px)), not the whole pad: ' + Math.round(gotW) + 'px of ' + before.padW + 'px');
  assert.equal(before.beforeLeft, '8px', 'sitting just inside the left edge: ' + before.beforeLeft);
  assert.equal(before.afterRight, '8px', 'and the other one inside the right edge: ' + before.afterRight);
  assert.equal(before.halfPos, 'relative', 'the labels sit above the zones: ' + before.halfPos);
  assert.ok(Number(before.halfZ) >= 1, 'with a stacking order of their own: ' + before.halfZ);

  await p.evaluate(() => {
    const pad = document.getElementById('gesturePad'); const r = pad.getBoundingClientRect();
    const x = r.left + r.width * 0.15, y = r.top + r.height / 2;
    const d = () => pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, pointerType: 'touch', clientX: x, clientY: y }));
    const u = () => pad.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9, pointerType: 'touch', clientX: x, clientY: y }));
    d(); u(); setTimeout(() => { d(); u(); }, 60);
  });
  await p.waitForTimeout(400);
  const flash = await p.evaluate(() => document.getElementById('gpFlash').textContent);
  assert.match(flash, /^[-+]\d+s$/, 'premise: the pad still takes the double-tap through the zone: ' + flash);
  const after = await read();
  assert.ok(Math.abs(after.padH - before.padH) <= 2, 'and drawing the zones does not change the pad height: ' + before.padH + 'px before, ' + after.padH + 'px after');

  assert.deepEqual(thrown, [], 'the page threw nothing: ' + thrown.join(' | '));
  console.log('PASS the pad draws two ' + Math.round(gotW) + 'px zones of its ' + before.padW + 'px, and the double-tap still lands: ' + flash);
}).catch((e) => { console.error(e); process.exitCode = 1; });
