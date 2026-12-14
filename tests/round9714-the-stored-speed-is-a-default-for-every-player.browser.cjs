// Round 9714 (w2): the Speed setting was a default for the embedded player and nothing at all for a local
// file, which opened at the local card's own last rate. Same setting, two answers, depending on what you
// opened. This test stores a speed, reloads, opens a local file, and reads the rate the video actually
// plays at.
//
// What this measures and what it does not: the local half is measured end to end. The remote half cannot be
// driven from here - the app's message handler ignores anything whose source is not the player iframe, and
// this harness blocks the external request that would create one - so what is pinned for it is the single
// getter both paths read (`__vpStoredSpeed9714`), asserted below with the stored value. The getter is the
// reason the two cannot drift apart again: the local open path and the onReady path both call it instead of
// reading prefs.speed for themselves.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const setSpeed = (v) => p.evaluate((s) => {
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.speed = s;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  }, v);

  const openLocal = async () => {
    await p.evaluate(() => {
      const t = document.getElementById('trTarget261');
      if (t) { t.value = 'local'; t.dispatchEvent(new Event('change')); }
    });
    await p.locator('#lpFile').setInputFiles('/tmp/vp2/tests/round9218-thirty-seconds.mp4');
    await p.waitForFunction(() => {
      const v = document.getElementById('lpVideo');
      return v && v.currentSrc && v.readyState >= 1;
    }, null, { timeout: 20000 });
    await p.waitForTimeout(600);
  };

  // 1.5x stored, a reload, then a local file: the file opens at 1.5x
  await setSpeed(1.5);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await openLocal();
  const rate = await p.evaluate(() => document.getElementById('lpVideo').playbackRate);
  assert.ok(Math.abs(rate - 1.5) < 0.001, 'a local file opens at the stored speed (got ' + rate + ')');

  // the getter both paths read returns the same value
  const stored = await p.evaluate(() => (typeof window.__vpStoredSpeed9714 === 'function' ? window.__vpStoredSpeed9714() : 'missing'));
  assert.equal(stored, 1.5, 'one getter owns the speed a newly opened thing starts at');

  // and a stored 1x opens a local file at 1x, so the default is not simply "always 1.5"
  await setSpeed(1);
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await openLocal();
  const rate2 = await p.evaluate(() => document.getElementById('lpVideo').playbackRate);
  assert.ok(Math.abs(rate2 - 1) < 0.001, 'a stored 1x opens at 1x (got ' + rate2 + ')');

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });
