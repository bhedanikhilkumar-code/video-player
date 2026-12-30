// Round 9270: the caption bar can use more than half the video's width.
//
// The own caption bar was centred with left:50% and transform:translateX(-50%), and an absolutely positioned box
// with left:50% has only half the frame left to shrink into - so the declared max-width:88% never applied and the
// bar could never be wider than 50% of the picture, whatever the text size. Measured at Large with Bigger text on
// and a 204-character line: 395px of a 790px frame, nine lines, 407px tall in a 444px picture - the caption
// covered 92% of the frame. With the box spanning the frame and centred by its margins: 695px (88%), five lines,
// 231px (52% of the frame).
//
// Both halves are asserted: a long line uses the width it is allowed, and a short line still hugs its own text
// instead of stretching to 88%, centred either way.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  // Large text with Bigger text on, set the way the app stores them, then boot again so they are in force.
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    s.bigText = true;
    s.subSize329 = 2;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
  });
  await boot();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9270-'));
  const A = path.join(dir, 'bar.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  const long = 'This is a very long subtitle line that runs on and on, the kind a fast speaker produces when the captioner cannot break it, and it keeps going well past two hundred characters so the bar has to grow tall.';
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:30.000\n' + long + '\n';

  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'long.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  await p.waitForTimeout(700);
  await p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    v.muted = true;
    v.currentTime = 3;
    v.play().catch(() => {});
  });
  await p.waitForTimeout(900);
  await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(500);

  const bar = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const fb = document.getElementById('frameBox');
    const r = ov.getBoundingClientRect();
    const fr = fb.getBoundingClientRect();
    const cs = getComputedStyle(ov);
    return {
      text: (ov.textContent || '').trim(),
      fs: cs.fontSize,
      w: Math.round(r.width),
      frameW: Math.round(fr.width),
      pct: Math.round(100 * r.width / fr.width),
      h: Math.round(r.height),
      frameH: Math.round(fr.height),
      pctH: Math.round(100 * r.height / fr.height),
      lines: Math.round(r.height / parseFloat(cs.lineHeight)),
      topRel: Math.round(r.top - fr.top),
      bottomRel: Math.round(r.bottom - fr.top),
      centred: Math.abs((r.left + r.width / 2) - (fr.left + fr.width / 2)) < 2,
    };
  });

  const big = await bar();
  assert.equal(big.text.length, long.length, 'the long line is on the bar (' + big.text.length + ' characters)');
  assert.equal(big.fs, '32.5px', 'it is the large size with Bigger text on (' + big.fs + ')');
  assert.ok(big.pct >= 80, 'a long line uses most of the width it is allowed (' + big.pct + '% of ' + big.frameW + 'px)');
  assert.ok(big.lines <= 6, 'so it wraps into few lines (' + big.lines + ')');
  assert.ok(big.pctH <= 65, 'and does not cover most of the picture (' + big.pctH + '% of ' + big.frameH + 'px)');
  assert.ok(big.centred, 'the bar is centred on the picture');
  assert.ok(big.topRel >= 0 && big.bottomRel <= big.frameH, 'and it stays inside the picture (' + big.topRel + '-' + big.bottomRel + ')');
  await p.screenshot({ path: '/downloads/round9270-long-line.png', clip: await p.evaluate(() => { const r = document.getElementById('frameBox').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }) });

  // A short line still hugs its own words - the width is a ceiling, not a fixed size.
  await p.evaluate(() => { document.getElementById('subOv314').textContent = 'Short line'; });
  await p.waitForTimeout(250);
  const short = await bar();
  assert.ok(short.pct <= 35, 'a short line stays narrow (' + short.pct + '%)');
  assert.ok(short.centred, 'and is still centred');
  await p.screenshot({ path: '/downloads/round9270-short-line.png', clip: await p.evaluate(() => { const r = document.getElementById('frameBox').getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }) });

  console.log('PASS the caption bar uses the width it is allowed at large text (' + big.pct + '%, ' + big.lines + ' lines, ' + big.pctH + '% of the frame) and a short line still hugs its words (' + short.pct + '%)');
});
