// Round 9768 (w2): the offenders the card-toast check found, first of them.
//
// The speed-ramp card reported both of its answers in toasts - "Speed raised to 1.25x" and "Speed back to 1x" - while
// its own line carried the standing description. The line preferred the description, so a message written there would
// have been overwritten by the next paint; the precedence is the fix (the same one handout263 needed in round 9764), and
// the messages come through it now.
//
// The ramp accumulates against the wall clock, so the test moves Date.now forward in two-second steps - a gap under the
// three seconds the code guards with, which is what makes the accumulation count. That is a fake clock, not a sleep: the
// app's own logic decides when to raise the speed.

const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await fake.install(p);
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.rampMin = 2; prefs.rampMax = 1.5; prefs.speed = 1; prefs.lang = 'en';
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

  const load = async (id) => {
    await p.evaluate((vid) => {
      const i = document.getElementById('linkInput');
      i.value = 'https://www.youtube.com/watch?v=' + vid;
      i.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('loadBtn').click();
    }, id);
    await p.waitForTimeout(2200);
  };
  const rampLine = () => p.evaluate(() => (document.getElementById('rampMsg260') || {}).textContent.replace(/\s+/g, ' ').trim());

  // The standing description, before anything happens.
  await load('dQw4w9WgXcQ');
  assert.match(await rampLine(), /Speeds up one step after every 2 minutes/, 'the line carries the standing description: ' + await rampLine());

  // Run the ramp forward on a fake clock until it raises the speed.
  const ramp = await p.evaluate(() => {
    const orig = Date.now;
    let shift = 0;
    Date.now = () => orig() + shift;
    let t = 0, raised = false;
    for (let i = 0; i < 120; i++) {
      shift += 2000; t += 2;
      window.__vpRampTick(t);
      if (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').speed > 1) { raised = true; break; }
    }
    Date.now = orig;
    return { raised, speed: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').speed };
  });
  assert.equal(ramp.raised, true, 'the ramp raised the speed on the fake clock');
  assert.equal(await rampLine(), 'Speed raised to ' + ramp.speed + 'x', 'the raise is reported in the card line: ' + await rampLine());

  // A new video puts the speed back, and that answer lands in the same line.
  await load('aaaaaaaaaaa');
  await p.waitForTimeout(800);
  assert.match(await rampLine(), /^Speed back to 1x$/, 'the speed going back is reported in the card line: ' + await rampLine());

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
