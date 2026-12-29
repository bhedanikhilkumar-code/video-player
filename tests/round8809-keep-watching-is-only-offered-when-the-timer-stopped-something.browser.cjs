// Round 8809: the "Keep watching 10 more min" chip promises to continue what the sleep timer stopped. It was offered
// whenever playback was paused when the timer fired, and a file that had ENDED on its own is paused too - so watching
// a short file to its end and leaving it open got you a chip that set ten minutes of countdown with nothing to watch.
//
// The two states look the same to "is it paused" and are different facts: the timer stopped something that was
// playing, or it found playback already stopped. This drives both, with a timer seeded to fire in seconds.
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round445-harness.cjs')(async ({ p, c, pick, files, errors, origin }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp8809-'));
  const longFile = path.join(dir, 'Long.mp4');
  cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=navy:s=160x90:r=1',
    '-t', '3700', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'stillimage', '-crf', '51', '-g', '600', '-y', longFile]);
  await c.addInitScript(() => {
    try { localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 12000)); } catch (e) {}
  });

  // the timer clears its stored end time when it fires, which is the one signal both cases share - the chip itself
  // is what case A asserts is absent
  const fireIn = async () => {
    await p.waitForFunction(() => !localStorage.getItem('vp-sleep-end.v1'), null, { timeout: 25000 });
    await p.waitForTimeout(400);
  };
  const state = () => p.evaluate(() => {
    const v = document.querySelector('#lpVideo'), more = document.getElementById('sleepMore');
    const pill = document.getElementById('sleepPill');
    return { ended: v.ended, paused: v.paused, t: Math.round(v.currentTime || 0),
      moreHidden: more ? more.hidden : 'missing', pill: pill ? (pill.textContent || '').trim().slice(0, 90) : 'missing' };
  });

  // A: the file ends on its own, well before the timer
  await p.goto(origin + '/?cb=8809a');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443);
  await pick([files[0]]);
  await p.waitForTimeout(300);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 34; v.play(); });
  await p.waitForTimeout(3000);
  const endedFirst = await state();
  assert.equal(endedFirst.ended, true, 'the file finished before the timer');
  await fireIn();
  const atFireEnded = await state();
  assert.equal(atFireEnded.paused, true, 'the timer left playback paused');
  assert.equal(atFireEnded.moreHidden, true, `no chip is offered when there is nothing to continue: ${JSON.stringify(atFireEnded)}`);

  // B: the timer stops a file that is playing, so the chip is offered and it resumes
  await p.goto(origin + '/?cb=8809b');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443);
  await pick([{ name: 'Long.mp4', mimeType: 'video/mp4', buffer: fs.readFileSync(longFile) }]);
  await p.waitForTimeout(300);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 3; v.play(); });
  await fireIn();
  const atFirePlaying = await state();
  assert.equal(atFirePlaying.paused, true, 'the timer paused the file that was playing');
  assert.equal(atFirePlaying.moreHidden, false, 'and the chip is offered, because there is something to continue');
  await p.evaluate(() => document.getElementById('sleepMore').click());
  await p.waitForTimeout(1200);
  const resumed = await state();
  assert.equal(resumed.paused, false, 'pressing it carries on with the file');
  await p.waitForTimeout(1200);
  const later = await state();
  assert.ok(later.t > resumed.t, `and the file is really playing (${resumed.t} to ${later.t})`);

  assert.deepEqual(errors, []);
  console.log('PASS round 8809: the Keep watching chip is offered only when the timer stopped something that was playing');
});
