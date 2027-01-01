// Round 10771 (w12, timers lane): the last ten seconds of a running timer look like the last ten seconds.
//
// The pill warms at a minute (html.vp-sleep-soon) and then says the same thing for the next fifty. Measured on the tip
// with the timer restored at thirty seconds and at six: the pill's box 338x66 in both, no class for the last ten, and
// nothing on the pill changes as the countdown crosses ten - a person relying on the timer gets no stronger signal at
// the moment it matters than at any second before it.
//
// After: html carries vp-sleep-ten for the last ten seconds and the pill beats a ring once a second. The ring is a
// pseudo-element with a shadow, so the pill's own transform and box are untouched - measured 338x66 in both states, and
// round 8713 still holds the narrow pill inside its box (a ring placed with a negative inset added 3px of scrollable
// overflow there, 145 in 142, and is why it is a shadow inside the box instead). Calm motion, low-fx and
// reduced-motion keep it still and show a steady ring.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot }) => {
  const read = () => p.evaluate(() => {
    const pill = document.getElementById('sleepPill');
    const cs = getComputedStyle(pill, '::after');
    const r = pill.getBoundingClientRect();
    const cls = document.documentElement.className || '';
    return { ten: /\bvp-sleep-ten\b/.test(cls), soon: /\bvp-sleep-soon\b/.test(cls), anim: cs.animationName, dur: cs.animationDuration, op: parseFloat(cs.opacity), box: [Math.round(r.width), Math.round(r.height)] };
  });
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 30000)));
  await boot();
  await p.waitForTimeout(700);
  const half = await read();
  assert.equal(half.ten, false, 'half a minute left is not the last ten seconds');
  assert.equal(half.anim, 'none', 'and the pill does not beat (' + half.anim + ')');
  assert.equal(half.op, 0, 'and its ring is not on (' + half.op + ')');
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 6000)));
  await boot();
  await p.waitForTimeout(700);
  const ten = await read();
  assert.equal(ten.ten, true, 'the last ten seconds are marked: ' + ten.ten);
  assert.equal(ten.anim, 'vpSleepTenBeat', 'and the pill beats (' + ten.anim + ')');
  assert.equal(ten.dur, '1s', 'once a second (' + ten.dur + ')');
  assert.deepEqual(ten.box, half.box, 'and the pill does not move or grow: ' + JSON.stringify(half.box) + ' then ' + JSON.stringify(ten.box));
  const a = (await read()).op;
  await p.waitForTimeout(450);
  const b = (await read()).op;
  assert.notEqual(a, b, 'the ring is moving, not painted once (' + a + ' then ' + b + ')');
  await p.evaluate(() => document.documentElement.classList.add('low-fx'));
  await p.waitForTimeout(200);
  const calm = await read();
  assert.equal(calm.anim, 'none', 'low-fx keeps it still (' + calm.anim + ')');
  assert.ok(calm.op > 0.5, 'and shows a steady ring instead (' + calm.op + ')');
  console.log('PASS the last ten seconds beat a ring on the pill (' + ten.dur + '), the pill box holds ' + ten.box.join('x') + ', and low-fx keeps it still');
});
