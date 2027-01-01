// Round 9272: the caption bar is fitted to the picture on a short screen.
//
// At Large with Bigger text on, in a landscape phone viewport (812x375), a 300-character caption made a 363px
// bar inside a 379px picture - 96% of the frame - and its first line was cut off above the top edge. With Easier
// reading on the bar was 568px, taller than the picture, with 215px of it gone. That is the round 9270 defect in
// a different frame: the bar was allowed to grow without any limit but the width.
//
// The bar keeps the size the person chose, and only a line that cannot fit is drawn smaller - down to half the
// chosen size - so what a person gets is smaller words they can read rather than big words cut off. A normal
// caption keeps its full size, which is asserted here so the fit cannot quietly shrink every caption.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    s.bigText = true;
    s.subSize329 = 2;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(s));
  });
  // A landscape phone: the height is the scarce thing here, not the width.
  await p.setViewportSize({ width: 812, height: 375 });
  await boot();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9272-'));
  const A = path.join(dir, 'short.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  const very = 'This caption line is deliberately long enough to test the worst case a person can meet: a fast speaker, a captioner who could not break it, and a line that runs to three hundred characters so the bar has to grow very tall indeed on a short screen where there is little height to spare at all.';
  const normal = 'A normal caption line, two lines at most.';

  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);

  // Load a cue the way a person does, so the app's own paint path runs - not by writing into the overlay.
  const loadCue = async (text) => {
    const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:30.000\n' + text + '\n';
    await p.evaluate(({ vtt }) => {
      const f = new File([vtt], 'line.vtt', { type: 'text/vtt' });
      const dt = new DataTransfer();
      dt.items.add(f);
      const el = document.getElementById('subFile314');
      el.files = dt.files;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, { vtt });
    await p.waitForTimeout(500);
    await p.evaluate(() => {
      const v = document.getElementById('lpVideo');
      v.muted = true;
      v.currentTime = 3;
      v.play().catch(() => {});
    });
    await p.waitForTimeout(700);
  };

  const bar = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const fb = document.getElementById('frameBox');
    const r = ov.getBoundingClientRect();
    const fr = fb.getBoundingClientRect();
    const cs = getComputedStyle(ov);
    return {
      text: (ov.textContent || '').trim(),
      fs: parseFloat(cs.fontSize),
      frameH: Math.round(fr.height),
      h: Math.round(r.height),
      pctH: Math.round(100 * r.height / fr.height),
      topRel: Math.round(r.top - fr.top),
      above: r.top < fr.top - 1,
      lines: Math.round(r.height / parseFloat(cs.lineHeight)),
      hidden: ov.hidden,
    };
  });

  // 1. the defect: a caption that cannot fit must be made to fit, not cut off at the top.
  await loadCue(very);
  const long = await bar();
  assert.equal(long.hidden, false, 'the long cue is on screen');
  assert.equal(long.text.length, very.length, 'and it is the whole line (' + long.text.length + ' characters)');
  assert.ok(!long.above, 'the bar is not cut off above the picture (top at ' + long.topRel + ')');
  assert.ok(long.pctH <= 65, 'and does not cover most of the picture (' + long.pctH + '% of ' + long.frameH + 'px)');
  assert.ok(long.fs >= 16, 'while the words stay readable (' + long.fs + 'px)');
  assert.ok(long.lines >= 3, 'broken over several lines (' + long.lines + ')');
  await p.screenshot({ path: '/downloads/round9272-fitted.png', clip: await p.evaluate(() => { const r = document.getElementById('frameBox').getBoundingClientRect(); return { x: Math.max(0, r.left), y: Math.max(0, r.top), width: r.width, height: Math.min(r.height, innerHeight - Math.max(0, r.top)) }; }) });

  // 2. Easier reading makes the same line taller - it must still fit.
  await p.evaluate(() => { document.documentElement.classList.add('easy-read'); window.dispatchEvent(new Event('resize')); });
  await p.waitForTimeout(400);
  const easy = await bar();
  assert.ok(!easy.above, 'with Easier reading on the bar still fits (top at ' + easy.topRel + ')');
  assert.ok(easy.pctH <= 70, 'and stays under 70% of the picture (' + easy.pctH + '%)');
  await p.evaluate(() => { document.documentElement.classList.remove('easy-read'); window.dispatchEvent(new Event('resize')); });
  await p.waitForTimeout(300);

  // 3. a normal caption keeps the size the person chose - the fit is for lines that cannot fit.
  await loadCue(normal);
  const ok = await bar();
  assert.equal(ok.fs, 32.5, 'a normal caption keeps its full size (' + ok.fs + 'px)');
  assert.ok(ok.pctH <= 30, 'and takes little of the picture (' + ok.pctH + '%)');

  console.log('PASS a caption that cannot fit is drawn smaller rather than cut off (' + long.fs + 'px, ' + long.pctH + '% of the frame), and a normal caption keeps its size (' + ok.fs + 'px)');
});
