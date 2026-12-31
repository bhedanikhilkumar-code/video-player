// GUARD-BUDGET: 200 s - two real ramps, 60 s and 30 s of watching each, on the device player.
// Round 13687 (lane 13): the sound fade takes the length that is chosen.
//
// The sleep card's "Fade over: 30 sec / 1 min / 2 min" row picks how long the sound takes to reach silence before the timer
// pauses. Three ways that can be wrong, and all three are asserted here on the device player's own `volume`, because a ramp
// that is the right shape at the wrong length would pass a "did it fade" guard:
//   1. it starts near full and ends near silence;
//   2. it takes the length that was chosen, measured between the first sample off full and the last sample at the floor;
//   3. two different lengths take two different times, so the number on the chip is the number in the ramp.
// Extended by round 13700 (lane 13): the same row carries "Fade the picture to dark", which rides the same window through --vp-sleepfade, so the 30 second pass
// samples that too: one pass, both promises.
const assert = require('node:assert/strict');
const fs = require('node:fs');

const FLOOR = 0.06;
const TOLERANCE_S = 6;   // a 2 s sample grid, and the tick that reads the clock, on a 1 CPU box

async function ramp(p, fadeLen, samples) {
  await p.evaluate((len) => {
    localStorage.setItem('vp-sleep-fade.v1', '1');
    localStorage.setItem('vp-sleep-fadelen.v1', String(len));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ sleepPicFade: true }));
  }, fadeLen);
  await p.reload();
  await p.waitForTimeout(1600);
  const bytes = fs.readFileSync(__dirname + '/round9218-thirty-seconds.mp4');
  await p.locator('#lpFile').setInputFiles({ name: 'clip.mp4', mimeType: 'video/mp4', buffer: bytes });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.loop = true; try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(500);
  const base = await p.evaluate(() => document.getElementById('lpVideo').volume);
  await p.evaluate(() => { document.getElementById('sleepMinutes').value = '1'; document.getElementById('sleepStart').click(); });
  const series = [], pics = [];
  for (let i = 0; i < samples; i++) {
    await p.waitForTimeout(2000);
    series.push(await p.evaluate(() => Math.round(document.getElementById('lpVideo').volume * 100) / 100));
    pics.push(await p.evaluate(() => {
      const raw = getComputedStyle(document.documentElement).getPropertyValue('--vp-sleepfade') || 'brightness(1)';
      const m = /brightness\(([0-9.]+)\)/.exec(raw);
      return m ? Math.round(Number(m[1]) * 100) / 100 : 1;
    }));
    if (series.length > 3 && series[series.length - 1] >= 0.95 && series[series.length - 2] < 0.2) break;
  }
  return { base, series, pics };
}

function rampSeconds(series, base) {
  const first = series.findIndex((v) => v < base - 0.03);
  let last = -1;
  series.forEach((v, i) => { if (v <= FLOOR + 0.02) last = i; });
  return first < 0 || last < 0 ? null : (last - first) * 2;
}

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  // 1 + 2. the 30 second fade: starts full, ends near silence, and takes about 30 s
  const a = await ramp(p, 30, 40);
  assert.ok(a.base > 0.9, 'the device player starts near full volume, saw ' + a.base);
  assert.ok(a.series[0] >= a.base - 0.03, 'the ramp starts from the volume the player had, saw ' + JSON.stringify(a.series.slice(0, 3)));
  assert.ok(a.series.some((v) => v <= FLOOR + 0.02), 'the 30 second fade reaches silence, saw ' + JSON.stringify(a.series));
  const aSecs = rampSeconds(a.series, a.base);
  assert.ok(aSecs !== null, 'the 30 second fade has a start and an end, saw ' + JSON.stringify(a.series));
  assert.ok(Math.abs(aSecs - 30) <= TOLERANCE_S, 'the 30 second fade takes about 30 s, measured ' + aSecs + ' s');

  // 3. the 1 minute fade takes its own length, not the 30 second one
  const b = await ramp(p, 60, 40);
  const bSecs = rampSeconds(b.series, b.base);
  assert.ok(bSecs !== null, 'the 1 minute fade has a start and an end, saw ' + JSON.stringify(b.series));
  assert.ok(Math.abs(bSecs - 60) <= TOLERANCE_S, 'the 1 minute fade takes about 60 s, measured ' + bSecs + ' s');
  assert.ok(bSecs - aSecs >= 18, 'the two lengths take two different times, saw ' + aSecs + ' s and ' + bSecs + ' s');
  // the picture fade rides the same window: full brightness at the start, near dark by the end
  assert.ok(a.pics[0] >= 0.98, 'the picture starts at full brightness, saw ' + JSON.stringify(a.pics.slice(0, 3)));
  assert.ok(a.pics.some((v) => v <= 0.2), 'the picture fade reaches near dark, saw ' + JSON.stringify(a.pics));
  console.log('sound fade: 30 s chip ramped in ' + aSecs + ' s, 1 min chip in ' + bSecs + ' s; picture reached ' + Math.min.apply(null, a.pics));
}).catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });
