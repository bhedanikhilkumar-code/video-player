// Round 9273: the note never sits on the caption bar.
//
// A note fired while a subtitle line was on screen - "Subtitles loaded: line.vtt (1 line)" - landed on the
// caption text and covered two rows of the line it was reporting on. Measured in a short viewport where the
// player fills the screen: the note's box and the bar's box overlapped by 88px.
//
// The fix publishes the bar's height as a CSS variable the toast's own bottom already adds up (the same shape
// the app uses for --vp-kb, --vp-pill-h and --vp-dock-h), so the note's place is a function of the bar's height
// rather than two boxes measured at different moments. Both boxes are measured here at four viewports, with the
// browser's own font at 200%, and the case with no bar at all is asserted so this cannot quietly move every note
// in the app.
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
  await p.setViewportSize({ width: 812, height: 600 });
  await boot();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9273-'));
  const A = path.join(dir, 'note.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  const long = 'This caption line is deliberately long enough to test the worst case a person can meet: a fast speaker, a captioner who could not break it, and a line that runs to three hundred characters so the bar has to grow tall.';

  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  // A cue that ends at five seconds, so the bar can be up (2s) or gone (8s) on demand.
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:05.000\n' + long + '\n';
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'note.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  await p.waitForTimeout(600);

  const seek = async (sec) => {
    await p.evaluate((s) => {
      const v = document.getElementById('lpVideo');
      v.muted = true;
      v.currentTime = s;
      v.play().catch(() => {});
    }, sec);
    await p.waitForTimeout(700);
  };
  const boxes = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const ov = document.getElementById('subOv314');
    const tr = t ? t.getBoundingClientRect() : null;
    const br = ov && !ov.hidden ? ov.getBoundingClientRect() : null;
    return {
      shown: !!(t && t.classList.contains('show')),
      toast: tr ? [Math.round(tr.top), Math.round(tr.bottom)] : null,
      bar: br && br.height > 0 ? [Math.round(br.top), Math.round(br.bottom)] : null,
      lift: getComputedStyle(document.documentElement).getPropertyValue('--vp-cap-h').trim(),
      bottom: t ? getComputedStyle(t).bottom : null,
      vh: innerHeight,
    };
  });
  const fire = () => p.evaluate(() => { window.toast('Subtitles loaded: note.vtt (1 line)', 9000); });

  const checkNoOverlap = async (label) => {
    const b = await boxes();
    assert.equal(b.shown, true, label + ': the note is up');
    assert.ok(b.bar, label + ': the caption bar is on screen');
    // No overlap means the two boxes do not intersect - the note above the bar, or below it where the bar sits
    // higher up the picture. Asserting "the note is above the bar" would fail a case that is already right.
    const overlap = b.toast[0] < b.bar[1] - 1 && b.toast[1] > b.bar[0] + 1;
    assert.ok(!overlap, label + ': the note sits clear of the bar (note ' + JSON.stringify(b.toast) + ', bar ' + JSON.stringify(b.bar) + ', lift ' + b.lift + ')');
    assert.ok(b.toast[0] >= 0, label + ': and the note is still on screen (top ' + b.toast[0] + ')');
    return b;
  };

  // 1. four viewports, the bar up, the note fired on top of it.
  await seek(2);
  for (const [w, h] of [[320, 160], [844, 390], [812, 600], [390, 844]]) {
    await p.setViewportSize({ width: w, height: h });
    await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(400);
    // The cue ends at five seconds, so each viewport is measured with the bar back on screen.
    await seek(2);
    await fire();
    await p.waitForTimeout(500);
    await checkNoOverlap(w + 'x' + h);
  }

  // 2. the browser's own font at 200%: the note gets taller, so this is the case where it needs the room most.
  await p.setViewportSize({ width: 812, height: 600 });
  await p.addStyleTag({ content: 'html{font-size:32px!important}' });
  await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);
  await seek(2);
  await fire();
  await p.waitForTimeout(500);
  const bigFont = await checkNoOverlap('812x600 at 200% font');
  assert.ok(parseFloat(bigFont.bottom) > 18, 'the note really did move (' + bigFont.bottom + ')');
  await p.screenshot({ path: '/downloads/round9273-note-clear.png', clip: await p.evaluate(() => { const r = document.getElementById('frameBox').getBoundingClientRect(); return { x: Math.max(0, r.left), y: Math.max(0, r.top), width: r.width, height: Math.min(r.height, innerHeight - Math.max(0, r.top)) }; }) });

  // 3. no bar on screen: the variable is 0 and the note sits exactly where it sits today.
  await seek(8);
  const noBar = await boxes();
  assert.equal(noBar.bar, null, 'the bar is gone (' + JSON.stringify(noBar.bar) + ')');
  assert.equal(noBar.lift, '0px', 'and the room it was taking is 0 (' + noBar.lift + ')');
  await fire();
  await p.waitForTimeout(500);
  const after = await boxes();
  assert.equal(after.bottom, '18px', 'the note is back at its own place (' + after.bottom + ')');

  console.log('PASS the note clears the caption bar at 320x160, 844x390, 812x600 and 390x844 and at 200% font, and sits where it always did when there is no bar');
});
