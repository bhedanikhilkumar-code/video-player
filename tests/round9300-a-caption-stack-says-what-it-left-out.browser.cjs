// GUARD-BUDGET: 120 s
// Round 9300: a caption stack that cannot fit says what it left out.
//
// Round 9240 draws every cue that covers this moment and lets the bar grow; the fit shrinks the text to half the chosen
// size and then stops. Four long cues at one instant reached that floor and stood 125px tall against the 109px limit
// the fit is meant to keep - everything shown, at 7px, over the picture, and nothing telling the person there was more
// than they could read. Now the stack shows the cues that fit, in the file's own order, and says how many are left out.
//
// Round 9300 repair, w6: this guard drove tests/round9218-thirty-seconds.mp4, which is h264 - the box's Chrome does not
// decode it (measured 2026-12-31: #lpVideo stays at readyState 0 with duration NaN), so no cue ever became active and the
// first assertion read "the bar is up" as false without the stack having been measured at all. The file it drives now is
// the committed webm beside it, tests/fixtures/w30-two-seconds.webm (VP8 + opus, 20.008 s), loaded through the app's own
// picker, and the four cues are laid on that file's 20 s with the instant at 4 s. The assertions are unchanged.
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
const CLIP = path.resolve(__dirname, 'fixtures/w30-two-seconds.webm');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  assert.ok(require('node:fs').existsSync(CLIP), 'the fixture this guard drives is committed beside it: ' + CLIP);
  const [chooser] = await Promise.all([p.waitForEvent('filechooser', { timeout: 20000 }), p.locator('#lpPickBtn').click()]);
  await chooser.setFiles(CLIP);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return !!v && isFinite(v.duration) && v.duration > 0; }, null, { timeout: 30000 });
  const long = 'This caption line is deliberately long enough to test the worst case a person can meet: a fast speaker, a captioner who could not break it, and a line that runs to three hundred characters so the bar has to grow tall and the fit has to shrink it.';
  const vtt = ['WEBVTT', '',
    '00:00:01.333 --> 00:00:19.900', long, '',
    '00:00:02.000 --> 00:00:19.900', long, '',
    '00:00:02.667 --> 00:00:19.900', long, '',
    '00:00:03.333 --> 00:00:19.900', long, ''].join('\n');
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'stack.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  // The bar is painted from the file's own timeupdate/seeked, and the first paint after a load can land anywhere from
  // a few hundred ms to over a second - a fixed sleep read an empty bar as "the stack overflows". This waits for the
  // bar instead, and says so if it never comes up.
  await p.waitForTimeout(400);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 4; v.play().catch(() => {}); });
  await p.waitForFunction(() => { const ov = document.getElementById('subOv314'); return !!ov && !ov.hidden && (ov.textContent || '').trim().length > 0; }, null, { timeout: 15000 }).catch(() => {});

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
