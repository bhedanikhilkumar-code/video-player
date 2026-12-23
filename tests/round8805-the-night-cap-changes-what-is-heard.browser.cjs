// Round 8805: 8804 proved the gain was set, which is not the same claim as the sound being capped.
//
// This measures the sound itself. An analyser is attached where the cap is applied and the same file is measured at
// night and in the day: if the promise holds, the night level is the cap's share of the day level, not equal to it.
// On a tree with no cap node the analyser falls back to the player's output, which is the whole signal - so the two
// levels come out equal and the assertion fails for the reason that matters.
const assert = require('node:assert/strict');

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
  await p.goto(origin + '/?cb=8805-test');
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443);
  await pick([files[0]]);
  await p.waitForTimeout(300);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(1200);

  // build the player's audio graph the way a person does, at unity boost, so both trees are measured the same way
  await p.evaluate(() => {
    const g = document.getElementById('lpGain');
    if (g) { g.value = '100'; g.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  await p.waitForTimeout(700);

  const tap = await p.evaluate(() => {
    const ctx = window.__lpCtx;
    const node = window.__vpNightCapNode8477 || window.__lpOutput276;
    if (!ctx || !node) return { ok: false };
    const an = ctx.createAnalyser(); an.fftSize = 2048; node.connect(an);
    window.__an8805 = an; window.__buf8805 = new Float32Array(an.fftSize);
    return { ok: true, where: window.__vpNightCapNode8477 ? 'cap' : 'output', state: ctx.state };
  });
  assert.ok(tap.ok, 'the player exposes the place the sound can be measured');
  assert.equal(tap.state, 'running', 'the audio graph is running, so the sound is real');

  const rms = () => p.evaluate(async () => {
    const an = window.__an8805, buf = window.__buf8805;
    let sum = 0, n = 0;
    for (let i = 0; i < 12; i++) {
      an.getFloatTimeDomainData(buf);
      for (let j = 0; j < buf.length; j++) { sum += buf[j] * buf[j]; n++; }
      await new Promise((r) => setTimeout(r, 40));
    }
    return Math.sqrt(sum / n);
  });

  const night = await rms();
  await p.evaluate(() => { window.__fakeHour = 12; const v = document.querySelector('#lpVideo'); v.pause(); v.play(); });
  await p.waitForTimeout(700);
  const day = await rms();

  assert.ok(night > 0 && day > 0, `both measurements heard something (night ${night.toFixed(4)}, day ${day.toFixed(4)})`);
  const share = night / day;
  assert.ok(share > 0.2 && share < 0.45, `at night the sound is the cap's share of the day, not the same sound: ${share.toFixed(3)} of it`);
  assert.notEqual(tap.where, 'output', 'measured where the cap is applied, not upstream of it');

  assert.deepEqual(errors, []);
  console.log('PASS round 8805: at night the sound a local file makes is ' + Math.round(share * 100) + '% of the day level, measured not assumed');
});
