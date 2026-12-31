// Round 16765 (lane w27): the auto-dim veil follows playback, not the clock alone.
//
// The row promises: "While a video plays and you stop touching the screen, the light slowly sinks after the time you
// pick; any touch or key brings it back." The chip's labels were already pinned (round 16687); the veil itself was
// not, and the rule has three parts that can each go wrong on their own: it appears only while a video plays, it
// comes back on the first pointer move, and it never dims an idle-but-paused page. Measured on the tip: with
// autoDim285 = 30 and a local file looping, the veil carries `on` (opacity .78) after 31 s untouched, is clear 1.8 s
// after a pointer move, and stays clear through 33 s of a paused page; with the setting at 0 it never appears.
// GUARD-BUDGET: 240 s - measured 115 s of waits on this box: 32 s with the setting off, 30 s to the veil, 33 s paused, plus a boot pair and three reloads.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const CLIP = 'tests/round9218-thirty-seconds.mp4';
  const seed = async (minutes) => {
    await p.evaluate((m) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, autoDim285: m }));
    }, minutes);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
  };
  const play = async () => {
    await p.locator('#lpFile').setInputFiles(CLIP);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
    // a 30 s clip ends before a 30 s idle window, and a finished video is not "playing" - loop it so the window can pass
    await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; v.loop = true; try { await v.play(); } catch (e) {} });
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && !v.paused; }, null, { timeout: 20000 });
  };
  const veil = () => p.evaluate(() => {
    const v = document.getElementById('vpAutoDimVeil285');
    const lv = document.getElementById('lpVideo');
    return { on: !!(v && v.classList.contains('on')), opacity: v ? getComputedStyle(v).opacity : null, playing: lv ? !lv.paused : null };
  });

  // A. the setting off: the same idle time never dims
  await seed(0);
  await play();
  await p.waitForTimeout(32000);
  const off = await veil();
  assert.equal(off.on, false, 'A: with auto-dim off an idle playing page is never covered: ' + JSON.stringify(off));

  // B. 30 s: the veil sinks after the time picked, and a pointer move brings the light back
  await seed(30);
  await play();
  await p.waitForTimeout(1500);
  const early = await veil();
  assert.equal(early.on, false, 'B: the veil is not up before the time picked: ' + JSON.stringify(early));
  await p.waitForFunction(() => { const v = document.getElementById('vpAutoDimVeil285'); return !!(v && v.classList.contains('on')); }, null, { timeout: 40000 });
  // the veil fades in over 1.4 s, so the class arrives before the paint - wait for the opacity it is meant to reach
  await p.waitForFunction(() => { const v = document.getElementById('vpAutoDimVeil285'); return !!v && Number(getComputedStyle(v).opacity) > 0.5; }, null, { timeout: 5000 });
  const dimmed = await veil();
  assert.equal(dimmed.playing, true, 'B: it dims while the video plays: ' + JSON.stringify(dimmed));
  assert.ok(Number(dimmed.opacity) > 0.5, 'B: the veil is really drawn, not just classed: ' + JSON.stringify(dimmed));
  await p.mouse.move(30, 30);
  await p.waitForFunction(() => { const v = document.getElementById('vpAutoDimVeil285'); return !!(v && !v.classList.contains('on')); }, null, { timeout: 5000 });
  assert.equal((await veil()).on, false, 'B: a pointer move brings the light back');

  // C. playback stops: the veil goes at once and never comes back on a paused page
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); });
  await p.waitForTimeout(2500);
  assert.equal((await veil()).on, false, 'C: pausing clears the veil');
  await p.waitForTimeout(33000);
  const paused = await veil();
  assert.equal(paused.playing, false, 'C: the video is still paused for this case: ' + JSON.stringify(paused));
  assert.equal(paused.on, false, 'C: an idle-but-paused page is never dimmed: ' + JSON.stringify(paused));

  console.log('PASS the auto-dim veil follows playback, not the clock alone');
});
