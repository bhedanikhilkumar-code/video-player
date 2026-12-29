// Round 14692 (w15): after the A-B repeat's count was used up, the practice loop box still said "Loop active · Pass 1 of 3"
// while nothing was looping - lpDrillFinish7579 reset lpLoopCount to 0 and loopText() painted the first pass again.
// Measured on the base tree: A 0:05 / B 0:08 · 3s · Loop active · Pass 1 of 3, with the file paused at 8.07 s.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const FIXTURE = '/tmp/fixture60.mp4';
const box = (p) => p.evaluate(() => { const e = document.getElementById('lpLoopMsg'); return e ? (e.innerText || e.textContent || '').trim() : ''; });
const chip = (p, sel, attr, n) => p.evaluate(([sel, attr, n]) => { const b = document.querySelector(sel + ' button[' + attr + '="' + n + '"]'); if (b) b.click(); return !!b; }, [sel, attr, n]);
const watch = (p, from, ms) => p.evaluate(async ([from, ms]) => {
  const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
  const el = document.getElementById('lpLoopMsg');
  v.currentTime = from; await wait(300); v.play().catch(() => {});
  const seen = [];
  for (let i = 0; i < Math.round(ms / 200); i++) { await wait(200); const t = (el.innerText || el.textContent || '').trim(); if (!seen.length || seen[seen.length - 1] !== t) seen.push(t); }
  v.pause();
  return seen;
}, [from, ms]);

harness(async ({ p, c, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  await p.locator('#lpFile').setInputFiles(FIXTURE);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    v.currentTime = 5; await wait(700); document.getElementById('aBtn').click(); await wait(300);
    v.currentTime = 8; await wait(700); document.getElementById('bBtn').click(); await wait(400); v.pause();
  });

  // Case 2 (first, so the count is still live): during pass 2 of 3 the box must say Loop active and Pass 2 of 3.
  assert.ok(await chip(p, '#abLoopChips', 'data-loops', 3), 'the 3x loop-limit chip is missing');
  await new Promise((r) => setTimeout(r, 300));
  const mid = await watch(p, 7.5, 9000);
  const midHit = mid.filter((t) => /Loop active/.test(t) && /Pass 2 of 3/.test(t));
  assert.ok(midHit.length > 0, 'during the second pass the box never said "Loop active · Pass 2 of 3"; it said: ' + JSON.stringify(mid.slice(-3)));

  // Case 1: when the count is used up the box must say it finished, and must not claim a loop.
  const after = await watch(p, 7.5, 14000);
  const end = await box(p);
  assert.ok(/finished/i.test(end), 'after the repeat finished the box said "' + end + '" instead of naming the finish');
  assert.ok(!/Loop active/.test(end), 'after the repeat finished the box still said "Loop active": "' + end + '"');
  assert.ok(/3/.test(end), 'the finished line did not name the three passes: "' + end + '"');

  // Case 3: with no limit the loop keeps going and the box keeps saying so.
  assert.ok(await chip(p, '#abLoopChips', 'data-loops', 0), 'the ∞ loop-limit chip is missing');
  await new Promise((r) => setTimeout(r, 300));
  const endless = await watch(p, 7.5, 9000);
  const endlessEnd = endless[endless.length - 1];
  assert.ok(/Loop active/.test(endlessEnd), 'an endless loop stopped claiming to be active: "' + endlessEnd + '"');
  assert.ok(!/finished/i.test(endlessEnd), 'an endless loop claimed to have finished: "' + endlessEnd + '"');

  console.log('PASS round14692: the box says the repeat finished - mid "' + midHit[0] + '", end "' + end + '", endless "' + endlessEnd + '"');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
