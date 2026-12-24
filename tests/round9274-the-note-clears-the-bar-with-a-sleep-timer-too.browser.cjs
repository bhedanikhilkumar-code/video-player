// Round 9274: the note clears the caption bar with a sleep timer running too.
//
// Round 9273 lifted the note above the caption bar through --vp-cap-h, but only in the toast's base rule. The
// sleep pill, the add-to-home-screen card, the touch-lock veil and the docked mini player each have their own
// bottom rule, so a note fired while a sleep timer ran - someone falling asleep to a video with subtitles, which
// is exactly when a note landing on the words is worst - still landed on the bar.
//
// Same variable, five more calcs. Asserted the same way: the intersection of the two boxes, with the pill up and
// a note fired, so the case is the real combination rather than a simulated one.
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

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9274-'));
  const A = path.join(dir, 'pill.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  const long = 'This caption line is deliberately long enough to test the worst case a person can meet: a fast speaker, a captioner who could not break it, and a line that runs to three hundred characters so the bar has to grow tall.';

  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:05.000\n' + long + '\n';
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'pill.vtt', { type: 'text/vtt' });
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
  // The sleep timer's own chips, so the pill is the app's pill and not a class this test added.
  const startTimer = async () => {
    const chip = await p.evaluate(() => {
      const c = [...document.querySelectorAll('#sleepChips .chip')].find((x) => (x.dataset.value || '') === '30');
      if (!c) return null;
      c.click();
      return c.textContent.trim();
    });
    await p.waitForTimeout(600);
    return chip;
  };
  const boxes = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const ov = document.getElementById('subOv314');
    const pill = document.getElementById('sleepPill');
    const tr = t ? t.getBoundingClientRect() : null;
    const br = ov && !ov.hidden ? ov.getBoundingClientRect() : null;
    const pr = pill && pill.classList.contains('show') ? pill.getBoundingClientRect() : null;
    const r = (x) => (x && x.height > 0 ? [Math.round(x.top), Math.round(x.bottom)] : null);
    return {
      shown: !!(t && t.classList.contains('show')),
      toast: r(tr), bar: r(br), pill: r(pr),
      lift: getComputedStyle(document.documentElement).getPropertyValue('--vp-cap-h').trim(),
      bottom: t ? getComputedStyle(t).bottom : null,
    };
  });
  const fire = () => p.evaluate(() => { window.toast('Sleep timer set: 30 minutes', 9000); });
  const intersects = (a, b) => !!a && !!b && a[0] < b[1] - 1 && a[1] > b[0] + 1;

  // 1. the case that happens at 2am: a sleep timer running, captions on, and a note fired on top of both.
  await seek(2);
  const chip = await startTimer();
  assert.ok(chip, 'the sleep timer started from its own chip');
  const withPill = await boxes();
  assert.ok(withPill.pill, 'the sleep pill is on screen (' + JSON.stringify(withPill.pill) + ')');
  assert.ok(withPill.bar, 'the caption bar is on screen (' + JSON.stringify(withPill.bar) + ')');
  await fire();
  await p.waitForTimeout(600);
  const after = await boxes();
  assert.equal(after.shown, true, 'the note is up');
  assert.ok(!intersects(after.toast, after.bar), 'the note clears the caption bar with the pill up (note ' + JSON.stringify(after.toast) + ', bar ' + JSON.stringify(after.bar) + ', lift ' + after.lift + ')');
  assert.ok(!intersects(after.toast, after.pill), 'and still clears the sleep pill (pill ' + JSON.stringify(after.pill) + ')');
  await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);
  const clip = await p.evaluate(() => {
    const r = document.getElementById('frameBox').getBoundingClientRect();
    const y = Math.max(0, r.top), h = Math.min(r.height, innerHeight - y);
    return h > 10 ? { x: Math.max(0, r.left), y, width: r.width, height: h } : null;
  });
  if (clip) await p.screenshot({ path: '/downloads/round9274-pill-and-caption.png', clip });

  // 2. a wider screen too, because the pill and the bar sit differently there.
  await p.setViewportSize({ width: 844, height: 390 });
  await p.evaluate(() => document.getElementById('frameBox').scrollIntoView({ block: 'center' }));
  await p.waitForTimeout(400);
  await seek(2);
  await fire();
  await p.waitForTimeout(600);
  const wide = await boxes();
  assert.equal(wide.shown, true, 'the note is up on the wide screen');
  assert.ok(wide.bar, 'the bar is on screen there');
  assert.ok(!intersects(wide.toast, wide.bar), 'and the note clears it (note ' + JSON.stringify(wide.toast) + ', bar ' + JSON.stringify(wide.bar) + ', lift ' + wide.lift + ')');

  console.log('PASS the note clears the caption bar with a sleep timer running, on a phone and on a wide screen, and still clears the pill');
});
