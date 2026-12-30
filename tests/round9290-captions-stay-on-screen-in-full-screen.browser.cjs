// Round 9290: the caption bar stays on screen in full screen.
//
// Three overlays were carried into the fullscreen surface on fullscreenchange - the touch-lock veil, the eye-rest
// overlay and the limit card - and the caption bar was not. Full screen leaves #frameBox where it was in the page, so
// the bar stayed there too: measured on 8a37c48 at 390x844, the video at 12..856 and the bar at 1527..1596, 700px
// below the screen, with a cue up. The one thing a viewer who cannot hear needs was the thing full screen removed.
//
// The bar now joins the same list, and the fit and the note lift are re-measured because its box has moved.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9290-'));
  const A = path.join(dir, 'fs.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:20.000\nThis caption should be readable in full screen: it names the defect if it is not there.\n';
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'fs.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 2; v.play().catch(() => {}); });
  await p.waitForTimeout(800);

  const read = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const v = document.getElementById('lpVideo');
    const R = (x) => { const r = x.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right) }; };
    return {
      fs: (document.fullscreenElement || {}).id || null,
      vw: innerWidth, vh: innerHeight,
      bar: ov && !ov.hidden ? R(ov) : null,
      video: R(v),
      text: ov ? (ov.textContent || '').trim().slice(0, 90) : '',
      parent: ov ? (ov.parentElement.id || ov.parentElement.tagName.toLowerCase()) : null,
    };
  });

  const before = await read();
  assert.ok(before.bar, 'the caption bar is up before full screen (' + JSON.stringify(before) + ')');

  await p.evaluate(() => {
    const b = document.createElement('button');
    b.id = 'probeFs9290';
    b.style.cssText = 'position:fixed;top:0;left:0;z-index:99999';
    b.onclick = () => window.vpEnterFs(document.getElementById('lpFullWrap') || document.getElementById('frameBox'));
    document.body.appendChild(b);
  });
  await p.click('#probeFs9290');
  await p.waitForTimeout(1200);

  const fsUp = await read();
  assert.equal(fsUp.fs, 'lpFullWrap', 'full screen is on (' + JSON.stringify(fsUp.fs) + ')');
  assert.ok(fsUp.bar, 'the caption bar is still up in full screen');
  assert.match(fsUp.text, /readable in full screen/, 'and still holds the cue');
  assert.ok(fsUp.bar.top >= 0 && fsUp.bar.bottom <= fsUp.vh, 'the bar is inside the screen in full screen (bar ' + JSON.stringify(fsUp.bar) + ', screen ' + fsUp.vw + 'x' + fsUp.vh + ')');
  assert.ok(fsUp.bar.top < fsUp.video.bottom && fsUp.bar.bottom > fsUp.video.top, 'and sits on the picture, not off it (bar ' + JSON.stringify(fsUp.bar) + ', video ' + JSON.stringify(fsUp.video) + ')');
  await p.screenshot({ path: '/downloads/round9290-captions-in-full-screen.png' });

  await p.evaluate(() => document.exitFullscreen());
  await p.waitForTimeout(900);
  const back = await read();
  assert.equal(back.fs, null, 'full screen is off again');
  assert.ok(back.bar, 'the caption bar is still up after leaving full screen');
  assert.equal(back.parent, 'frameBox', 'and it is back inside the player frame (' + JSON.stringify(back.parent) + ')');

  console.log('PASS the caption bar is on screen in full screen, on the picture, and back in the frame after');
});
