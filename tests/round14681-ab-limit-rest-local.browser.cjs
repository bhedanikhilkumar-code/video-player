// Round 14681 (w15): the A-B panel's loop-limit chips and rest breather spoke only to abLoopBack, which sends seekTo to the
// YouTube iframe. With a device file the "3x" chip lit up, the readout said "loop 0/3", and the file wrapped six times in
// sixteen seconds; the "3s" rest chip was pressed and the file never paused at B. Measured on the base tree.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');
const FIXTURE = '/tmp/fixture60.mp4';
const label = (p) => p.evaluate(() => { const e = document.getElementById('abLabel'); return (e.innerText || e.textContent || '').trim(); });
const chip = (p, sel, attr, n) => p.evaluate(([sel, attr, n]) => { const b = document.querySelector(sel + ' button[' + attr + '="' + n + '"]'); if (b) b.click(); return !!b; }, [sel, attr, n]);
const trace = (p, from, ms) => p.evaluate(async ([from, ms]) => {
  const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
  v.currentTime = from; await wait(300);
  v.play().catch(() => {});
  const out = [];
  for (let i = 0; i < Math.round(ms / 100); i++) { await wait(100); out.push([Number(v.currentTime.toFixed(2)), v.paused ? 1 : 0]); }
  return { out, paused: v.paused };
}, [from, ms]);
const wraps = (t) => t.reduce((n, x, i) => (i > 0 && x[0] < t[i - 1][0] - 1 ? n + 1 : n), 0);
const pausedMs = (t) => t.filter((x) => x[1] === 1).length * 100;

harness(async ({ p, c, boot }) => {
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
  await boot();
  await new Promise((r) => setTimeout(r, 1200));
  await p.locator('#lpFile').setInputFiles(FIXTURE);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  const setAB = () => p.evaluate(async () => {
    const v = window.lpVideo, wait = (t) => new Promise((r) => setTimeout(r, t));
    v.currentTime = 5; await wait(700); document.getElementById('aBtn').click(); await wait(300);
    v.currentTime = 8; await wait(700); document.getElementById('bBtn').click(); await wait(400); v.pause();
  });

  // Control: no A-B set, the file must run past 8 s and never jump back.
  const control = await trace(p, 7.5, 2500);
  assert.strictEqual(wraps(control.out), 0, 'a file with no A-B set jumped back mid-play');

  await setAB();
  assert.strictEqual(await label(p), 'Repeating 0:05 to 0:08', 'the readout after A at 5 and B at 8 was "' + (await label(p)) + '"');

  // Loop limit 3: three passes, then the repeat is over and the readout says 3/3.
  assert.ok(await chip(p, '#abLoopChips', 'data-loops', 3), 'the 3x loop-limit chip is missing');
  await new Promise((r) => setTimeout(r, 300));
  const limited = await trace(p, 7.5, 20000);
  const lw = wraps(limited.out);
  assert.ok(lw <= 3, 'the loop said 3 passes and the file wrapped ' + lw + ' times in 20 s');
  assert.ok(lw >= 2, 'the file stopped looping before the limit: only ' + lw + ' pass(es)');
  const endLabel = await label(p);
  assert.ok(/3\/3/.test(endLabel), 'after three passes the readout said "' + endLabel + '" instead of 3/3');
  await p.evaluate(() => { try { lpVideo.pause(); } catch (e) {} });

  // Rest breather 3 s: with the limit off, the file must hold at B before each pass.
  assert.ok(await chip(p, '#abLoopChips', 'data-loops', 0), 'the ∞ loop-limit chip is missing');
  assert.ok(await chip(p, '#abRestChips299', 'data-rest', 3), 'the 3s rest chip is missing');
  await new Promise((r) => setTimeout(r, 300));
  const rested = await trace(p, 7.5, 12000);
  await p.evaluate(() => { try { lpVideo.pause(); } catch (e) {} });
  assert.ok(wraps(rested.out) >= 1, 'the file never wrapped with the rest set');
  assert.ok(pausedMs(rested.out) >= 2000, 'the rest said 3 s and the file paused ' + pausedMs(rested.out) + ' ms at B');

  console.log('PASS round14681: the A-B limit and rest reach a device file - ' + lw + ' passes then "' + endLabel + '", rest held ' + pausedMs(rested.out) + ' ms, control ran past 8 s');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });
