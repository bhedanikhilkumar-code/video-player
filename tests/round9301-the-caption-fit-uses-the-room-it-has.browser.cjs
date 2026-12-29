// Round 9301: the caption fit uses the room it has instead of stopping at its estimate.
//
// fitSub9226 estimates the next size by assuming the bar's height scales with the font. It does not: the padding and the
// border stay the same, so the linear answer overshoots downward and lands on the floor while a larger size still fits.
// Measured with two 300-character cues at 390x844 before the fix: 239px at 14px against a 109px limit, so the estimate
// asked for 6.4px, stopped at the 7px floor, and the bar then stood 69px - 40px of the room it is allowed, unused, with
// the words smaller than they needed to be.
//
// Four steps up from the estimate now find the largest size that still fits. The bar must use most of its limit and
// never exceed it.
//
// The lesson, for the next fit written anywhere in this app: an estimate that ignores the fixed parts of a box - the
// padding, the border, the line-height floor - will always undershoot, and a test that only asks "does it fit" cannot
// see it. Assert how much of the allowance is actually used, not only that the allowance is not exceeded. That is why
// this test's second assertion is 85% of the limit rather than 100% of it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9301-'));
  const A = path.join(dir, 'room.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  const long = 'This caption line is deliberately long enough to test the worst case a person can meet: a fast speaker, a captioner who could not break it, and a line that runs to three hundred characters so the bar has to grow tall.';
  const vtt = ['WEBVTT', '', '00:00:00.000 --> 00:00:20.000', long, '', '00:00:02.000 --> 00:00:08.000', long, ''].join('\n');
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'room.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 5; v.play().catch(() => {}); });
  await p.waitForTimeout(800);

  const m = await p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const fb = document.getElementById('frameBox');
    return { lines: (ov.textContent || '').split('\n').length, font: parseFloat(getComputedStyle(ov).fontSize) || 0, h: Math.round(ov.getBoundingClientRect().height), limit: Math.round(fb.clientHeight * 0.6), hidden: !!ov.hidden };
  });

  assert.equal(m.hidden, false, 'the two-cue stack is on screen (' + JSON.stringify(m) + ')');
  assert.equal(m.lines, 2, 'and both cues are drawn');
  assert.ok(m.h <= m.limit, 'the bar stays inside its limit (' + m.h + ' of ' + m.limit + ')');
  assert.ok(m.h >= m.limit * 0.85, 'and uses the room it has rather than stopping at its estimate (' + m.h + ' of ' + m.limit + ' at ' + m.font + 'px)');

  console.log('PASS the caption fit uses the room it has (' + m.h + 'px of a ' + m.limit + 'px limit at ' + m.font + 'px)');
});
