// Round 10772 (w12, timers lane): the last ten seconds differ in a still frame, not only in motion.
//
// Round 10771 gave the last ten seconds a beat, and reading the pixels showed the beat was invisible in a still: the
// ring was amber inside a pill already amber from a minute out, and the border band moved by about four units - (250.5,
// 233.4, 211.9) at thirty seconds against (250.6, 231.8, 207.9) at six.
//
// After: the last ten seconds carry a hotter colour of their own - border rgba(255,106,0,.95), a 3px ring at
// rgba(255,106,0,.9), the dot at #ff6a00 beating at 0.6s - and the border band moves by about 42 units (top/bottom blue
// 211.9 to 170.2, edge blue 199.9 to 156.6), read off the two screenshots these states produce.
//
// Two things this holds that a colour alone would not: the beat stays (motion is the part a person watching sees), and
// the minute state keeps the amber it had, because the change has to have somewhere to move from.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, boot }) => {
  const read = () => p.evaluate(() => {
    const pill = document.getElementById('sleepPill');
    const cs = getComputedStyle(pill); const af = getComputedStyle(pill, '::after');
    const dot = pill.querySelector('.sp-dot'); const dcs = dot ? getComputedStyle(dot) : null;
    const r = pill.getBoundingClientRect();
    return { ten: /\bvp-sleep-ten\b/.test(document.documentElement.className || ''), border: cs.borderColor, ring: af.boxShadow, anim: af.animationName, dur: af.animationDuration, op: parseFloat(af.opacity), dotBg: dcs && dcs.backgroundColor, dotDur: dcs && dcs.animationDuration, box: [Math.round(r.width), Math.round(r.height)] };
  });
  const rgb = (s) => { const m = String(s).match(/(\d+),\s*(\d+),\s*(\d+)/); return m ? [+m[1], +m[2], +m[3]] : null; };
  const dist = (a, b) => Math.round(Math.sqrt((a[0]-b[0])**2 + (a[1]-b[1])**2 + (a[2]-b[2])**2));
  await boot();
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 30000)));
  await boot(); await p.waitForTimeout(700);
  const half = await read();
  assert.equal(half.ten, false, 'half a minute left is not the last ten seconds');
  assert.equal(half.anim, 'none', 'and the pill does not beat (' + half.anim + ')');
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 6000)));
  await boot(); await p.waitForTimeout(700);
  const ten = await read();
  assert.equal(ten.ten, true, 'the last ten seconds are marked: ' + ten.ten);
  assert.equal(ten.anim, 'vpSleepTenBeat', 'and the pill beats (' + ten.anim + ')');
  assert.equal(ten.dur, '1s', 'once a second (' + ten.dur + ')');
  assert.deepEqual(ten.box, half.box, 'and the pill does not move or grow: ' + JSON.stringify(half.box) + ' then ' + JSON.stringify(ten.box));
  const d = dist(rgb(ten.border), rgb(half.border));
  assert.ok(d >= 60, 'the ten-second border is a different colour from the minute amber (distance ' + d + ')');
  assert.match(ten.ring, /0px 0px 0px 3px/, 'and its ring is 3px (' + ten.ring + ')');
  assert.equal(ten.dotDur, '0.6s', 'and the dot beats quicker (' + ten.dotDur + ' against ' + half.dotDur + ')');
  assert.notEqual(ten.dotBg, half.dotBg, 'and the dot takes the hotter colour (' + ten.dotBg + ')');
  assert.match(half.border, /255,\s*171,\s*64/, 'the minute state keeps the amber it had (' + half.border + ')');
  const a = (await read()).op;
  await p.waitForTimeout(450);
  const b = (await read()).op;
  assert.notEqual(a, b, 'the ring is still moving (' + a + ' then ' + b + ')');
  await p.evaluate(() => document.documentElement.classList.add('low-fx'));
  await p.waitForTimeout(200);
  const calm = await read();
  assert.equal(calm.anim, 'none', 'low-fx keeps it still (' + calm.anim + ')');
  console.log('PASS the last ten seconds differ in a still frame (colour distance ' + d + ', 3px ring, dot 0.6s), still beat, pill box ' + ten.box.join('x'));
});
