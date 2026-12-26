// Round 9261: a file with no speed of its own says where its speed came from.
//
// With "Remember speed per file" on, a file that has no speed saved for it opens at the player's
// saved speed - the rate the last file left behind. The chip row showed 1.5x lit with nothing to say
// that the 1.5x belonged to the player, not to this file, so a person had no way to tell a remembered
// speed from a carried one. The caption row already says where its shift came from (round 9259); the
// speed now says the same, and says the number. Two silences are part of the rule: with the memory
// off there is no per-file speed at all, and at the saved 1x nothing is being carried that anyone
// would wonder about - a note on every file is noise.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  // A toast lasts 1.5 s, so reading #vpToast after a fixed sleep misses the very note under test.
  // Every distinct note the page paints is recorded as it appears.
  await p.evaluate(() => {
    window.__toasts = [];
    let last = null;
    const tick = () => {
      const el = document.getElementById('vpToast');
      const t = el ? (el.textContent || '').trim() : '';
      if (t && t !== last) { window.__toasts.push(t); last = t; }
      if (!t) last = null;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const toasts = () => p.evaluate(() => window.__toasts.slice());
  const clearToasts = () => p.evaluate(() => { window.__toasts.length = 0; });
  const saidNoSpeed = async () => (await toasts()).filter((t) => /No speed saved for this file/.test(t));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9261-'));
  const mk = (n) => { const f = path.join(dir, n); fs.copyFileSync(path.join(__dirname, 'round9192-dark-frame.mp4'), f); return f; };
  const A = mk('carried-a.mp4');
  const B = mk('carried-b.mp4');
  const C = mk('carried-c.mp4');
  const D = mk('carried-d.mp4');

  const load = async (file) => {
    await p.setInputFiles('#lpFile', [file]);
    const name = path.basename(file);
    await p.waitForFunction((n) => {
      const v = document.getElementById('lpVideo');
      return v && v.readyState >= 1 && v.dataset.fileName276 === n;
    }, name, { timeout: 15000 });
    await p.waitForTimeout(600);
  };
  const clickSpeed = (label) => p.evaluate((label) => {
    const c = [...document.querySelectorAll('#lpSpeeds .chip')].find((x) => (x.textContent || '').trim() === label);
    if (!c) return false;
    c.click();
    return true;
  }, label);
  const state = () => p.evaluate(() => ({
    rate: document.getElementById('lpVideo').playbackRate,
    saved: JSON.parse(localStorage.getItem('vp-lp.v1') || '{}').rate,
    mem: JSON.parse(localStorage.getItem('vp-lpspeeds.v1') || '{}'),
    pref: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').lpSpdMem299 === true,
  }));

  // Positive control: the memory chip always says something, so the recorder must catch it. Without
  // this, every silence below could be a recorder that sees nothing.
  await p.evaluate(() => document.getElementById('lpSpdMemBtn299').click());
  await p.waitForTimeout(500);
  const control = await toasts();
  assert.ok(control.some((t) => /Each file keeps the speed you last set for it/.test(t)),
    'the probe sees a note the page paints (' + JSON.stringify(control) + ')');
  assert.equal((await state()).pref, true, 'the per-file speed memory is on');
  await clearToasts();

  // A file that does keep a speed: 1.5x is now both its own memory and the player's saved speed.
  await load(A);
  assert.equal(await clickSpeed('1.5x'), true, 'the 1.5x chip is there');
  await p.waitForTimeout(400);
  const afterA = await state();
  assert.equal(afterA.rate, 1.5, 'A plays at 1.5x');
  assert.equal(afterA.saved, 1.5, 'the player saved 1.5x');
  assert.ok(Object.values(afterA.mem).includes(1.5), 'A kept its own 1.5x (' + JSON.stringify(afterA.mem) + ')');

  // The defect: a second file has no speed of its own, opens at the carried 1.5x, and says nothing.
  await clearToasts();
  await load(B);
  const b = await state();
  assert.equal(b.rate, 1.5, 'B opens at the saved 1.5x');
  assert.ok(!Object.keys(b.mem).some((k) => k.indexOf('carried-b.mp4') === 0), 'B has no memory of its own');
  const bNotes = await saidNoSpeed();
  assert.equal(bNotes.length, 1, 'B says where its 1.5x came from (' + JSON.stringify(await toasts()) + ')');
  assert.match(bNotes[0], /1\.5x/, 'the note says the number (' + JSON.stringify(bNotes[0]) + ')');

  // Silence 1: memory off. There is no per-file speed then, so nothing should be explained.
  await p.evaluate(() => document.getElementById('lpSpdMemBtn299').click());
  await p.waitForTimeout(400);
  assert.equal((await state()).pref, false, 'the per-file speed memory is off');
  await clearToasts();
  await load(C);
  assert.equal((await saidNoSpeed()).length, 0, 'memory off says nothing (' + JSON.stringify(await toasts()) + ')');

  // Silence 2: memory on, saved speed back at 1x. Nothing is being carried.
  await p.evaluate(() => document.getElementById('lpSpdMemBtn299').click());
  await p.waitForTimeout(400);
  assert.equal(await clickSpeed('1x'), true, 'the 1x chip is there');
  await p.waitForTimeout(400);
  assert.equal((await state()).saved, 1, 'the player saved 1x again');
  await clearToasts();
  await load(D);
  assert.equal((await state()).rate, 1, 'D opens at 1x');
  assert.equal((await saidNoSpeed()).length, 0, 'a saved 1x says nothing (' + JSON.stringify(await toasts()) + ')');

  // The other branch of the same handler still speaks: the saved speed is 1x now, so a file that does
  // have its own 1.5x gets it back and says so.
  await clearToasts();
  await load(A);
  const aBack = await toasts();
  assert.ok(aBack.some((t) => /Speed for this file: 1\.5x/.test(t)),
    'a file with its own speed still reports it (' + JSON.stringify(aBack) + ')');

  console.log('PASS a carried speed names itself and the number, and the two quiet cases stay quiet');
});
