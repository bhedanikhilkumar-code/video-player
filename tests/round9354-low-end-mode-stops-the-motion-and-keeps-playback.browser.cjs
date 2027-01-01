// Round 9354: "Low-end mode ... Stops app animations, ripples, smooth scrolling and vibration. Video playback is
// unchanged. Your device's reduced-motion setting always takes priority."
//
// Three claims, each read where a person would feel it: an animated element really stops animating, a playing file keeps
// playing at the same rate, and the device's own reduced-motion setting wins whether or not Low-end mode is on.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  // An element the app animates when motion is on.
  await p.evaluate(() => {
    const d = document.createElement('div');
    d.className = 'vp-land';
    d.id = 'probe9354';
    d.textContent = 'probe';
    document.body.appendChild(d);
  });
  const anim = () => p.evaluate(() => getComputedStyle(document.getElementById('probe9354')).animationName);

  const before = await anim();
  assert.notEqual(before, 'none', 'the probe animates while motion is on (' + before + ')');

  await p.evaluate(() => { const c = document.getElementById('a11yLow'); c.checked = true; c.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(500);
  const lowFx = await p.evaluate(() => document.documentElement.classList.contains('low-fx'));
  assert.equal(lowFx, true, 'Low-end mode marks the page');
  const during = await anim();
  assert.equal(during, 'none', 'and the animation stops (' + during + ')');

  // Video playback is unchanged: a real file plays at its own rate.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9354-'));
  const A = path.join(dir, 'clip.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.play().catch(() => {}); });
  await p.waitForTimeout(1200);
  const played = await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    return { time: v.currentTime, rate: v.playbackRate, paused: v.paused };
  });
  assert.ok(played.time > 0.2, 'the file plays with Low-end mode on (' + played.time.toFixed(2) + 's in)');
  assert.equal(played.paused, false, 'and it is not paused');
  assert.equal(played.rate, 1, 'and its speed is untouched');

  // The device's own setting wins, with Low-end mode off.
  await p.evaluate(() => { const c = document.getElementById('a11yLow'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(400);
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.waitForTimeout(400);
  const reduced = await p.evaluate(() => ({
    api: typeof window.vpReducedMotion === 'function' ? window.vpReducedMotion() : null,
    anim: getComputedStyle(document.getElementById('probe9354')).animationName,
    lowFx: document.documentElement.classList.contains('low-fx'),
  }));
  assert.equal(reduced.api, true, 'the app sees the device setting');
  assert.equal(reduced.anim, 'none', 'and the animation stops for it even with Low-end mode off (' + reduced.anim + ')');
  assert.equal(reduced.lowFx, false, 'without pretending Low-end mode is on');

  console.log('Round 9354: animation ' + before + ' -> none under Low-end mode; the file played ' + played.time.toFixed(2) + 's at ' + played.rate + 'x; the device setting alone stops the animation too');
  process.exit(0);
});
