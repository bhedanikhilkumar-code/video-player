// Round 9267: a saved place survives a switch to another file.
//
// The place a file was left at is kept in vp-lp-pos.v1, keyed by name|size|last-modified. Saving deleted the
// entry first and only wrote it back when the position was worth keeping, and picking another file makes a save
// fire while the element still stands at 0:00 of the file being left - so the place for that file was deleted
// and never written back. Measured before the fix: a place at 0:12 for file A, then opening file B, left the
// store empty. A place that vanishes is data loss, which is why this comes before anything else.
//
// The end of a file still gives its place up: a file watched to its end must not open near its end, and that
// behaviour is asserted here so the fix cannot quietly remove it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9267-'));
  const mk = (n) => { const f = path.join(dir, n); fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), f); return f; };
  const A = mk('keep-a.mp4');
  const B = mk('keep-b.mp4');
  const load = async (file) => {
    await p.setInputFiles('#lpFile', [file]);
    await p.waitForFunction((n) => {
      const v = document.getElementById('lpVideo');
      return v && v.readyState >= 2 && v.dataset.fileName276 === n;
    }, path.basename(file), { timeout: 20000 });
    await p.waitForTimeout(700);
  };
  const keyNow = () => p.evaluate(() => {
    const d = document.getElementById('lpVideo').dataset;
    return d.fileName276 + '|' + d.fileSize5575 + '|' + d.fileModified7544;
  });
  const givePlace = (key, sec) => p.evaluate(({ key, sec }) => {
    const m = JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}');
    m[key] = sec;
    localStorage.setItem('vp-lp-pos.v1', JSON.stringify(m));
  }, { key, sec });
  const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'));

  await load(A);
  const keyA = await keyNow();
  await load(B);
  const keyB = await keyNow();

  // 1. the defect: a place kept for the file being left must still be there after the switch.
  await load(A);
  await givePlace(keyA, 12);
  assert.equal((await saved())[keyA], 12, 'the place is there before the switch');
  await load(B);
  const afterSwitch = await saved();
  assert.equal(afterSwitch[keyA], 12, 'the place survives the switch to another file (' + JSON.stringify(afterSwitch) + ')');

  // 2. and it is still the place the player comes back to, with the note that says so.
  await load(A);
  await p.waitForTimeout(600);
  assert.ok(Math.abs(await p.evaluate(() => document.getElementById('lpVideo').currentTime) - 12) < 1.5,
    'and the file comes back to it');

  // 3. the end of a file still gives its place up: a finished file must not open near its end.
  await load(B);
  await givePlace(keyB, 8);
  assert.equal((await saved())[keyB], 8, 'the second file has a place too');
  await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    v.muted = true;
    v.currentTime = 29;
    v.play().catch(() => {});
  });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.getElementById('lpVideo').pause());
  await p.waitForTimeout(600);
  const afterEnd = await saved();
  assert.ok(!(keyB in afterEnd), 'a file watched to its end gives its place up (' + JSON.stringify(afterEnd) + ')');
  const e9267 = afterEnd[keyA]; const v9267 = typeof e9267 === 'number' ? e9267 : (e9267 && e9267.t);
  assert.equal(v9267, 12, 'and it does not take the other file\'s place with it (' + JSON.stringify(afterEnd) + ')');

  console.log('PASS a saved place survives a switch to another file, still resumes, and a finished file still gives its place up');
});
