// Round 14794 (w15): the A-B rest's own pause was indistinguishable from a pause somebody else made, so a sleep timer that
// fired during a rest had the file started again three seconds later. Measured by hand on the base tree: rest 3 s, loop A 5 /
// B 8, the sleep timer's own two statements (window.__vpSleepStopped300 = true and the element's pause) applied at the rest -
// and four seconds later the element was playing again at 5.97 s.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const FIXTURE = '/tmp/fixture60.mp4';

harness(async ({ p, c, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  await p.locator('#lpFile').setInputFiles(FIXTURE);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  const out = await p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    const chip = (sel, attr, n) => { const b = document.querySelector(sel + ' button[' + attr + '="' + n + '"]'); if (b) b.click(); return !!b; };
    const atRest = async () => { for (let i = 0; i < 40; i++) { await wait(100); if (v.paused && v.currentTime > 7.4) return true; } return false; };
    const r = {};
    v.currentTime = 5; await wait(700); document.getElementById('aBtn').click(); await wait(300);
    v.currentTime = 8; await wait(700); document.getElementById('bBtn').click(); await wait(400); v.pause();
    chip('#abLoopChips', 'data-loops', 0); chip('#abRestChips299', 'data-rest', 3); await wait(400);
    // Control: a plain rest still wraps - the fix must not take the breather away.
    v.currentTime = 7.5; await wait(300); v.play().catch(() => {});
    const controlRest = await atRest();
    let wrapped = false;
    for (let i = 0; i < 60; i++) { await wait(100); if (v.currentTime < 6) { wrapped = true; break; } }
    v.pause();
    r.control = { rest: controlRest, wrapped };
    // The defect: the sleep timer's pause lands during a rest.
    v.currentTime = 7.5; await wait(300); v.play().catch(() => {});
    const rest = await atRest();
    window.__vpSleepStopped300 = true; v.pause();
    await wait(4000);
    r.foreign = { rest, paused: v.paused, pos: Number(v.currentTime.toFixed(2)) };
    v.pause(); window.__vpSleepStopped300 = false;
    return r;
  });
  assert.ok(out.control.rest, 'the rest never held the file at B in the control run');
  assert.ok(out.control.wrapped, 'a plain rest no longer wraps to A - the breather was taken away');
  assert.ok(out.foreign.rest, 'the rest never held the file at B in the measured run');
  assert.ok(out.foreign.paused, 'the sleep timer paused the file and the rest started it again: playing at ' + out.foreign.pos + ' s');
  assert.ok(out.foreign.pos > 7.4, 'the rest moved the playhead to ' + out.foreign.pos + ' s after a pause it did not make');
  console.log('PASS round14794: a foreign pause survives the rest - control wrapped, timer pause held at ' + out.foreign.pos + ' s');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
