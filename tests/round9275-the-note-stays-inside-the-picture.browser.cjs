// Round 9275: the note stays inside the picture, not merely clear of the caption bar.
//
// Round 9273/9274 lifted the note above the caption bar, and on a 320x160 phone the lift had no ceiling: the note
// measured top -97, entirely above the top edge of the screen. The assertion those rounds used - the two boxes do
// not intersect - was satisfied by a note nobody could see, which is worse than one that overlaps, because the app
// thinks it told the person something.
//
// The room left on screen is published as --vp-note-room and every bottom rule that adds the bar's height is capped
// by it, so on a picture too short for both the note moves to the top edge of the picture. Asserted in the four
// frames a phone and a small tablet meet: the note's box is fully inside the viewport, and clear of the bar.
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
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9275-'));
  const A = path.join(dir, 'inside.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  const long = 'This caption line is deliberately long enough to test the worst case a person can meet: a fast speaker, a captioner who could not break it, and a line that runs to three hundred characters so the bar has to grow tall.';

  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:20.000\n' + long + '\n';
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'inside.vtt', { type: 'text/vtt' });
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
  await seek(2);
  // The sleep timer's own chip, so the pill is the app's pill and the note has its pill lift on top of the bar's.
  const chip = await p.evaluate(() => {
    const c = [...document.querySelectorAll('#sleepChips .chip')].find((x) => (x.dataset.value || '') === '30');
    if (!c) return null;
    c.click();
    return c.textContent.trim();
  });
  await p.waitForTimeout(600);
  assert.ok(chip, 'the sleep timer started from its own chip');

  const boxes = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const ov = document.getElementById('subOv314');
    const r = (x) => (x && x.height > 0 ? { top: Math.round(x.top), bottom: Math.round(x.bottom), left: Math.round(x.left), right: Math.round(x.right) } : null);
    return {
      shown: !!(t && t.classList.contains('show')),
      toast: r(t ? t.getBoundingClientRect() : null),
      bar: ov && !ov.hidden ? r(ov.getBoundingClientRect()) : null,
      vw: innerWidth, vh: innerHeight,
      room: getComputedStyle(document.documentElement).getPropertyValue('--vp-note-room').trim(),
      lift: getComputedStyle(document.documentElement).getPropertyValue('--vp-cap-h').trim(),
    };
  });
  const fire = () => p.evaluate(() => { window.toast('Sleep timer set: 30 minutes', 9000); });
  const intersects = (a, b) => !!a && !!b && a.top < b.bottom - 1 && a.bottom > b.top + 1;

  for (const vp of [{ width: 320, height: 160 }, { width: 844, height: 390 }, { width: 812, height: 600 }, { width: 390, height: 844 }]) {
    const label = vp.width + 'x' + vp.height;
    await p.setViewportSize(vp);
    await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(400);
    await seek(2);
    await fire();
    await p.waitForTimeout(600);
    const b = await boxes();
    assert.equal(b.shown, true, 'the note is up on ' + label);
    assert.ok(b.bar, 'the caption bar is on screen on ' + label + ' (' + JSON.stringify(b.bar) + ')');
    assert.ok(b.toast.top >= 0, 'the note does not start above the top edge on ' + label + ' (note ' + JSON.stringify(b.toast) + ', room ' + b.room + ', lift ' + b.lift + ')');
    assert.ok(b.toast.bottom <= b.vh, 'and does not run off the bottom on ' + label + ' (note ' + JSON.stringify(b.toast) + ', viewport ' + b.vh + ')');
    assert.ok(b.toast.left >= 0 && b.toast.right <= b.vw, 'and stays between the side edges on ' + label + ' (note ' + JSON.stringify(b.toast) + ', viewport ' + b.vw + ')');
    assert.ok(!intersects(b.toast, b.bar), 'and clears the caption bar on ' + label + ' (note ' + JSON.stringify(b.toast) + ', bar ' + JSON.stringify(b.bar) + ')');
    if (label === '320x160') await p.screenshot({ path: '/downloads/round9275-note-inside.png' });
  }

  console.log('PASS the note stays fully inside the picture in all four frames, and clear of the caption bar');
});
