// Round 9262: a file with no boost of its own says where its boost came from.
//
// The per-file volume memory (round 301) keeps a boost for each file, and a file that has none opens at
// the boost the last file left on the slider. The slider showed 130% with nothing to say that the 130
// belonged to the player, not to this file - the same gap the speed had (round 9261) and the caption
// shift before it (round 9259). It says where the number came from now, and says the number. The two
// silences are part of the rule: with the memory off there is no per-file boost at all, and at the
// untouched 100% nothing is being carried.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  // A toast lasts a second or two, so reading #vpToast after a fixed sleep misses the note under test.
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
  const saidNoBoost = async () => (await toasts()).filter((t) => /No volume saved for this file/.test(t));

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9262-'));
  const mk = (n) => { const f = path.join(dir, n); fs.copyFileSync(path.join(__dirname, 'round9192-dark-frame.mp4'), f); return f; };
  const A = mk('boost-a.mp4');
  const B = mk('boost-b.mp4');
  const C = mk('boost-c.mp4');
  const D = mk('boost-d.mp4');

  const load = async (file) => {
    await p.setInputFiles('#lpFile', [file]);
    const name = path.basename(file);
    await p.waitForFunction((n) => {
      const v = document.getElementById('lpVideo');
      return v && v.readyState >= 1 && v.dataset.fileName276 === n;
    }, name, { timeout: 15000 });
    await p.waitForTimeout(600);
  };
  const setBoost = (value) => p.evaluate((value) => {
    const g = document.getElementById('lpGain');
    g.value = String(value);
    g.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  const state = () => p.evaluate(() => ({
    slider: Number(document.getElementById('lpGain').value),
    label: (document.getElementById('lpGainVal') || {}).textContent || '',
    saved: JSON.parse(localStorage.getItem('vp-lp.v1') || '{}').gain,
    mem: JSON.parse(localStorage.getItem('vp-lpvols.v1') || '{}'),
    pref: JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').lpVolMem301 === true,
  }));

  // Positive control: the memory chip always says something, so the recorder must catch it. Without it
  // every silence below could be a recorder that sees nothing.
  await p.evaluate(() => document.getElementById('lpVolMemBtn301').click());
  await p.waitForTimeout(500);
  const control = await toasts();
  assert.ok(control.some((t) => /Each file keeps the volume you last set for it/.test(t)),
    'the probe sees a note the page paints (' + JSON.stringify(control) + ')');
  assert.equal((await state()).pref, true, 'the per-file volume memory is on');
  await clearToasts();

  // A file that does keep a boost: 130% is now both its own memory and the player's saved boost.
  await load(A);
  await setBoost(130);
  await p.waitForTimeout(400);
  const afterA = await state();
  assert.equal(afterA.slider, 130, 'A sits at 130%');
  assert.equal(afterA.saved, 130, 'the player saved 130%');
  assert.ok(Object.values(afterA.mem).includes(130), 'A kept its own 130% (' + JSON.stringify(afterA.mem) + ')');

  // The defect: a second file has no boost of its own, opens at the carried 130%, and says nothing.
  await clearToasts();
  await load(B);
  const b = await state();
  assert.equal(b.slider, 130, 'B opens at the saved 130%');
  assert.ok(!Object.keys(b.mem).some((k) => k.indexOf('boost-b.mp4') === 0), 'B has no memory of its own');
  const bNotes = await saidNoBoost();
  assert.equal(bNotes.length, 1, 'B says where its 130% came from (' + JSON.stringify(await toasts()) + ')');
  assert.match(bNotes[0], /130%/, 'the note says the number (' + JSON.stringify(bNotes[0]) + ')');

  // Silence 1: memory off. There is no per-file boost then, so nothing should be explained.
  await p.evaluate(() => document.getElementById('lpVolMemBtn301').click());
  await p.waitForTimeout(400);
  assert.equal((await state()).pref, false, 'the per-file volume memory is off');
  await clearToasts();
  await load(C);
  assert.equal((await saidNoBoost()).length, 0, 'memory off says nothing (' + JSON.stringify(await toasts()) + ')');

  // Silence 2: memory on, boost back at the untouched 100%. Nothing is being carried.
  await p.evaluate(() => document.getElementById('lpVolMemBtn301').click());
  await p.waitForTimeout(400);
  await setBoost(100);
  await p.waitForTimeout(400);
  assert.equal((await state()).saved, 100, 'the player saved 100% again');
  await clearToasts();
  await load(D);
  assert.equal((await state()).slider, 100, 'D opens at 100%');
  assert.equal((await saidNoBoost()).length, 0, 'an untouched 100% says nothing (' + JSON.stringify(await toasts()) + ')');

  // The other branch of the same handler still speaks: the boost in play is 100%, so A's own 130% comes
  // back and says so.
  await clearToasts();
  await load(A);
  const aBack = await toasts();
  assert.ok(aBack.some((t) => /Volume for this file: 130%/.test(t)),
    'a file with its own boost still reports it (' + JSON.stringify(aBack) + ')');

  console.log('PASS a carried boost names itself and the number, and the two quiet cases stay quiet');
});
