// Round 9300: a caption stack that cannot fit says what it left out.
//
// Round 9240 draws every cue that covers this moment and lets the bar grow; the fit shrinks the text to half the chosen
// size and then stops. Four long cues at one instant reached that floor and stood 125px tall against the 109px limit
// the fit is meant to keep - everything shown, at 7px, over the picture, and nothing telling the person there was more
// than they could read. Now the stack shows the cues that fit, in the file's own order, and says how many are left out.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9300-'));
  const A = path.join(dir, 'stack.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  const long = 'This caption line is deliberately long enough to test the worst case a person can meet: a fast speaker, a captioner who could not break it, and a line that runs to three hundred characters so the bar has to grow tall and the fit has to shrink it.';
  const vtt = ['WEBVTT', '',
    '00:00:02.000 --> 00:00:20.000', long, '',
    '00:00:03.000 --> 00:00:20.000', long, '',
    '00:00:04.000 --> 00:00:20.000', long, '',
    '00:00:05.000 --> 00:00:20.000', long, ''].join('\n');
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'stack.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 6; v.play().catch(() => {}); });
  await p.waitForTimeout(800);

  const m = await p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const fb = document.getElementById('frameBox');
    return { text: (ov.textContent || '').trim(), h: Math.round(ov.getBoundingClientRect().height), limit: Math.round(fb.clientHeight * 0.6), font: getComputedStyle(ov).fontSize, hidden: !!ov.hidden };
  });

  assert.equal(m.hidden, false, 'the bar is up with four cues at one instant (' + JSON.stringify(m) + ')');
  assert.ok(m.h <= m.limit, 'the stack stays inside the fit\'s limit instead of overflowing it (bar ' + m.h + ' of ' + m.limit + ' at ' + m.font + ')');
  assert.match(m.text, /more captions? at this moment/, 'and says how many captions it left out (' + JSON.stringify(m.text.slice(-60)) + ')');
  assert.match(m.text, /This caption line is deliberately long enough/, 'while still showing the first cues in the file\'s order');

  console.log('PASS a four-cue stack stays inside the fit\'s limit and names the captions it left out (' + m.h + 'px of ' + m.limit + ')');
});
