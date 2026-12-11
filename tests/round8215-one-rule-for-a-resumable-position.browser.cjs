// Round 8215: the writer saved any position from zero up to ten seconds before the end, while the resume
// read only above five seconds - two rules for one fact, and the one-to-five-second gap was written, took
// one of the thirty keys, and could never be used. There is now one rule, called by the writer and by the
// resume, and the writer refuses to store what the resume would never read.
//
// The second half is a pin on where the resume runs, because that is the fragile fact rather than the
// behaviour: it lives inside the loadedmetadata handler that also restores the remembered loop, after it,
// so vid.duration is known when the rule is asked. A future change that moved it earlier - into loadstart
// or into the source-setting code - would make the rule compare against NaN and silently never resume,
// and no behaviour test would notice, because the file would simply start at zero.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();

  // 1. the one rule, at its boundaries
  const usable = (t, d) => p.evaluate(([t, d]) => window.__vpPosUsable8215(t, d), [t, d]);
  assert.equal(await usable(6, 600), true, 'six seconds into a ten-minute file resumes');
  assert.equal(await usable(5, 600), false, 'five seconds does not: the floor is where a resume starts, not a place to resume to');
  assert.equal(await usable(3, 600), false, 'three seconds does not, and is the case the writer used to store');
  assert.equal(await usable(0, 600), false, 'zero does not');
  assert.equal(await usable(590, 600), false, 'exactly ten seconds from the end does not');
  assert.equal(await usable(589, 600), true, 'eleven seconds from the end does');
  assert.equal(await usable(595, 600), false, 'five seconds from the end does not');
  assert.equal(await usable(6, NaN), false, 'an unknown duration is not usable');
  assert.equal(await usable(6, 0), false, 'a zero duration is not usable');
  assert.equal(await usable(6, Infinity), false, 'a stream with no finite duration is not usable');
  assert.equal(await usable('6', 600), false, 'a string is not a position');

  // 2. one rule, not two: neither the writer nor the resume carries its own comparison any more
  const src = await p.evaluate(() => fetch('/index.html').then(r => r.text()));
  assert.ok(!/t > 5 && t < vid\.duration - 10/.test(src), 'the resume no longer carries its own comparison');
  assert.ok(!/vid\.currentTime < vid\.duration - 10/.test(src), 'the writer no longer carries its own comparison');
  const mentions = src.split('__vpPosUsable8215').length - 1;
  assert.ok(mentions >= 3, 'the rule is defined once and asked by the writer and the resume, got ' + mentions + ' mentions');
  assert.ok(/var pos8215 = Math\.floor\(vid\.currentTime\);/.test(src), 'the writer asks about the whole number of seconds it will store');

  // 3. the pin: the resume asks the rule inside the loadedmetadata handler, after the loop restore
  const call = src.indexOf('if (window.__vpPosUsable8215(t, vid.duration)) vid.currentTime = t;');
  assert.ok(call > 0, 'the resume asks the rule');
  const open = src.lastIndexOf('vid.addEventListener("loadedmetadata", function () {', call);
  const nextTop = src.indexOf('\n  vid.addEventListener(', call);
  assert.ok(open > 0 && nextTop > call, 'the resume sits inside a loadedmetadata handler, not at load: ' + open + ' < ' + call + ' < ' + nextTop);
  const loopPaint = src.indexOf('__vpLoopMemPaint7547', open);
  assert.ok(loopPaint > 0 && loopPaint < call, 'and after the loop restore in that handler, so the duration is already known');
  assert.deepEqual(errors, []);
  console.log('PASS one rule decides a resumable position, and the resume still runs where the duration is known');
}).catch(e => { console.error(e); process.exitCode = 1; });
