// Round 16751 (w19, tempo trainer): "Faster each loop" does nothing on a file from this device.
//
// Measured by w17 on the base with a local clip playing and an A-B loop set: the Tempo trainer row is on screen,
// the "Faster each loop" chip is lit, and the file loops (positions 7.71, 6.22, 7.39, 5.5, 6.78, 8.1 over six
// seconds) - while the player's playbackRate stays at 1 and the speed chip never moves. The step lives in the saved
// video's loop (app-1's abLoopBack), and a device file's loop is app-3's own (lpLoopCount), so the two never meet.
//
// The guard loads a real clip through the file picker, sets A and B, lights the chip, and reads the rate after the
// loop has landed back on A more than once.
const assert = require('node:assert/strict');
const path = require('node:path');
const FIX = path.join(__dirname, 'round9377-three-second-silence.mp4');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(900);
  const input = await p.$('#lpFile');
  assert.ok(input, 'the file picker is there');
  await input.setInputFiles(FIX);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && !v.hidden && v.readyState >= 1; }, null, { timeout: 30000 });
  await p.waitForTimeout(600);
  // a short passage, so two passes happen inside the guard's patience
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 0.3; });
  await p.evaluate(() => document.getElementById('lpSetA').click());
  await p.waitForTimeout(400);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 1.3; });
  await p.evaluate(() => document.getElementById('lpSetB').click());
  await p.waitForTimeout(300);
  const loop = await p.evaluate(() => (document.getElementById('lpLoopMsg').textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60));
  // light the tempo trainer
  const lit = await p.evaluate(() => {
    const chips = document.getElementById('tempoChips297');
    if (!chips) return 'no tempo row';
    const b = Array.from(chips.querySelectorAll('button')).find((x) => /Faster each loop/.test(x.textContent || ''));
    if (!b) return 'no faster chip';
    b.click();
    return (b.textContent || '').trim();
  });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(700);
  const moving = await p.evaluate(async () => {
    const v = document.getElementById('lpVideo');
    const t0 = v.currentTime;
    await new Promise((r) => setTimeout(r, 500));
    return { advanced: Math.abs(v.currentTime - t0) > 0.05 || v.currentTime !== t0, paused: v.paused, t0: t0, t1: v.currentTime };
  });
  console.log('playing=' + JSON.stringify(moving));
  assert.ok(!moving.paused, 'the clip is playing: ' + JSON.stringify(moving));
  const start = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return { rate: v.playbackRate, t: v.currentTime }; });
  // let the loop land back on A at least twice
  await p.waitForTimeout(4200);
  const after = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const chip = Array.from(document.querySelectorAll('#lpSpeeds .chip')).find((c) => c.classList.contains('active'));
    return { rate: v.playbackRate, chip: chip ? (chip.textContent || '').trim() : '', t: v.currentTime };
  });
  console.log('loop=' + JSON.stringify(loop) + ' lit=' + JSON.stringify(lit) + ' start=' + JSON.stringify(start) + ' after=' + JSON.stringify(after));
  assert.ok(after.rate > start.rate + 0.004, 'the pass stepped the speed: start ' + start.rate + ' after ' + after.rate);
  process.exit(0);
});
