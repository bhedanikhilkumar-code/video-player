// Round 9293: the caption bar re-fits when the picture it is fitted to changes size.
//
// The fit (fitSub9226) is computed from the player frame's height and ran on a window resize and on each new cue. A file
// that swaps resolution mid-play changes the frame's box without either of those happening - the video element fires
// its own resize event when videoWidth and videoHeight change - so the bar kept the size it was given for the old
// picture until the next cue happened to arrive.
//
// The test changes the frame's height the way a resolution swap does, fires the video's own resize event, and asserts
// the bar re-fits at once: its height comes back under the fit's limit without waiting for a cue.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9293-'));
  const A = path.join(dir, 'fit.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:20.000\nThis caption line is deliberately long enough to wrap over several lines in a short frame, so the fit has something to do when the picture changes size underneath it.\n';
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'fit.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  await p.waitForTimeout(600);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 2; v.play().catch(() => {}); });
  await p.waitForTimeout(700);

  const read = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const fb = document.getElementById('frameBox');
    return { font: getComputedStyle(ov).fontSize, h: Math.round(ov.getBoundingClientRect().height), limit: Math.round(fb.clientHeight * 0.6), frameH: fb.clientHeight };
  });

  const before = await read();
  assert.ok(before.h <= before.limit, 'the bar fits before the picture changes (' + JSON.stringify(before) + ')');

  // A resolution swap changes the box the bar is fitted to; the video's own resize event is what tells the app.
  await p.evaluate(() => {
    const fb = document.getElementById('frameBox');
    fb.style.height = '120px';
    document.getElementById('lpVideo').dispatchEvent(new Event('resize'));
  });
  await p.waitForTimeout(400);
  const after = await read();
  assert.ok(after.frameH < before.frameH, 'the frame really got shorter (' + before.frameH + ' -> ' + after.frameH + ')');
  assert.ok(after.h <= after.limit, 'the bar re-fits at once, without waiting for a cue (bar ' + after.h + ' of a ' + after.limit + ' limit, font ' + after.font + ')');

  console.log('PASS the caption bar re-fits the moment the picture changes size, without waiting for a cue');
});
