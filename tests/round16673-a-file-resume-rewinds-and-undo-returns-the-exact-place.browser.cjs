// GUARD-BUDGET: 90 s - three resume cycles on one page (a file left at 8 s, at 20 s, and one Undo), measured 46 s alone
// on this box on 2026-12-31.
//
// Round @N@ (w12, timers lane): "Rewind on resume" (vp-rewback.v1, chips 5s / 10s / 30s, default 10) promises that a
// half-watched video comes back a few seconds early. It was honoured on the YouTube id and library paths only, so a local
// file resumed through the Continue-watching card started at the exact second with 5 s chosen - measured on the base:
// left at 20.0 s, the same file back at 20.00. The file path rewinds now, when the place is 20 s in or more, and the
// note's Undo goes to the exact place instead of the start.
//
// Three cases, all on the app's own store: a place under the 20 s threshold comes back exact, a place past it comes back
// the chosen number of seconds early, and the Undo takes the person to the exact place they left.
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  await boot();
  const setRew = (n) => p.evaluate((n) => localStorage.setItem('vp-rewback.v1', String(n)), n);
  const near = (got, want, what) => assert.ok(Math.abs(got - want) <= 1.5,
    what + ': expected about ' + want + ' s, read ' + got);

  const resume = async () => {
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
    await pick([files[0]]);
    await p.waitForTimeout(1200);
    return p.evaluate(() => ({
      t: +(document.querySelector('#lpVideo').currentTime || 0).toFixed(2),
      undo: !!document.querySelector('#vpToast .vp-undo'),
      toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim()
    }));
  };
  const leaveAt = async (sec) => {
    await pick([files[0]]);
    await p.evaluate((s) => { const v = document.querySelector('#lpVideo'); v.currentTime = s; v.play(); }, sec);
    await p.waitForTimeout(2200);
    await p.evaluate(() => document.querySelector('#lpVideo').pause());
    await p.waitForTimeout(1800);
    const store = await p.evaluate(() => localStorage.getItem('vp-lp-pos.v1'));
    assert.ok(store && /"t":/.test(store), 'the app saved a place to resume from: ' + String(store).slice(0, 160));
    return store;
  };

  // A place under the threshold comes back exact: 8 s left, 5 s chosen, still 8 s.
  await setRew(5);
  await leaveAt(8);
  const small = await resume();
  near(small.t, 8, 'a place under 20 s comes back where it was');

  // A place past the threshold comes back the chosen number of seconds early: 20 s left, 5 s chosen, 15 s.
  await leaveAt(20);
  const back = await resume();
  near(back.t, 15, 'a place past 20 s comes back 5 s early with 5 s chosen');
  assert.match(back.toast, /Back at 0:15/, 'the note names the place it actually came back to: ' + back.toast);

  // The Undo takes the person to the exact place they left.
  assert.equal(back.undo, true, 'the note offers the Undo: ' + back.toast);
  await p.evaluate(() => document.querySelector('#vpToast .vp-undo').click());
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => +document.querySelector('#lpVideo').currentTime.toFixed(2));
  near(after, 20, 'the Undo returns the exact place');

  console.log('PASS a file resume rewinds by the chosen seconds, a short place stays exact, and the Undo returns the exact place');
});
