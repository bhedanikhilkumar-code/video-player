// Round 9714 (w2): the Speed setting was a default for the embedded player and nothing at all for a local
// file, which opened at the local card's own last rate. Same setting, two answers, depending on what you
// opened. This test stores a speed, reloads, opens a local file, and reads the rate the video actually
// plays at.
//
// Both halves are measured. The local half end to end: a stored speed, a reload, a local file, and the rate it
// plays at. The remote half through the fake player (tests/fake-player-iframe.cjs): the same stored speed, a
// YouTube link, and the command the app actually sends when the player reports it is ready - setPlaybackRate
// with the stored value. Round 9724 replaced the getter-only assertion this test started with; the getter is
// still the one source both paths read, and now the player's side is proved by a message rather than by reading
// that getter.
const path = require('node:path'); // Round 9453: fixture paths are built from this directory
const assert = require('node:assert/strict');
const fake = require('./fake-player-iframe.cjs');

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
    await p.locator('#lpFile').setInputFiles(path.resolve(__dirname, 'round9218-thirty-seconds.mp4'));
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

  // the player's side: the same stored speed reaches the embedded player when it reports it is ready
  await fake.install(p);
  await p.evaluate(() => {
    const i = document.getElementById('linkInput');
    i.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('loadBtn').click();
  });
  const sent = await fake.waitForCommand(p, 'setPlaybackRate', 8000);
  assert.ok(sent, 'the stored speed is sent to the player');
  assert.deepEqual(sent.args, [1.5], 'the command carries the stored speed');

  // and the shared getter, so the property that keeps the two paths together is pinned from its own side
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
