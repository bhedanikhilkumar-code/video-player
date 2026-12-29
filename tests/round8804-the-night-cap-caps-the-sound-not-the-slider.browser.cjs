// Round 8804: the Night volume row promises the sound is capped between 10 pm and 7 am, and it only ever capped the
// YouTube player. A local file played at full volume with the panel's own readout saying "30% (night cap)".
//
// The cap is a promise about what a person hears, not about where their slider sits, so it is a gain in the local
// player's audio chain: the slider keeps the level they chose, and their per-file memory keeps it too. This drives
// both directions in one run - night caps the sound and says so, day gives the sound back - and pins that the cap is
// applied once, so a later change that also writes the element's volume shows up here as a doubled cap.
const assert = require('node:assert/strict');

const near = (a, b) => Math.abs(a - b) <= 0.02;

require('./round445-harness.cjs')(async ({ p, c, pick, files, errors, origin }) => {
  await c.addInitScript(() => {
    window.__fakeHour = 23;
    const real = Date.prototype.getHours;
    Date.prototype.getHours = function () { return (typeof window.__fakeHour === 'number') ? window.__fakeHour : real.call(this); };
    try {
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.nightVol = 30; pr.volume = 100;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    } catch (e) {}
  });
  await p.goto(origin + '/?cb=8804-test');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443);
  const bootedAt = await p.evaluate(() => new Date().getHours());
  assert.equal(bootedAt, 23, 'the page boots at 23:30, so the panel paints the night state');

  await pick([files[0]]);
  await p.waitForTimeout(300);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(900);

  const night = await p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    const lab = document.getElementById('volLabel');
    return { volume: v.volume, gain: window.__vpNightCapGain8477, ctx: window.__vpNightCapCtx8477, label: lab ? lab.textContent : '' };
  });
  assert.equal(night.volume, 1, 'the slider stays where the person put it');
  assert.ok(night.gain != null, 'the app caps what is heard, at 23:30 with a 30% cap set');
  assert.ok(near(night.gain, 0.3), `the gain is exactly the cap over the chosen level, once: ${night.gain}`);
  assert.match(night.label, /30%/, `the panel says the cap is on: "${night.label}"`);
  assert.match(night.label, /night cap/i, `and names it: "${night.label}"`);

  // a lower level is capped the same way: at 80% on the element the gain is 0.375, so 30% is what is heard
  await p.evaluate(() => document.getElementById('lpVol80Btn').click());
  await p.waitForTimeout(300);
  const lower = await p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    return { volume: v.volume, gain: window.__vpNightCapGain8477 };
  });
  assert.equal(lower.volume, 0.8, 'the 80% chip sets the slider to 80%');
  assert.ok(near(lower.gain, 0.375), `and the gain follows so the sound is still 30%: ${lower.gain}`);

  // day: the same file gets its sound back, and the slider has not moved all along
  await p.evaluate(() => { window.__fakeHour = 12; const v = document.querySelector('#lpVideo'); v.pause(); v.play(); });
  await p.waitForTimeout(700);
  const day = await p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    const lab = document.getElementById('volLabel');
    return { volume: v.volume, gain: window.__vpNightCapGain8477, label: lab ? lab.textContent : '' };
  });
  assert.equal(day.volume, 0.8, 'the slider is still the level the person chose');
  assert.ok(near(day.gain, 1), `the sound is no longer capped in the day: ${day.gain}`);
  assert.doesNotMatch(day.label, /night cap/i, `and the panel stops claiming it: "${day.label}"`);

  assert.deepEqual(errors, []);
  console.log('PASS round 8804: the night cap caps what a local file sounds like and leaves the slider alone, at night and back in the day');
});
