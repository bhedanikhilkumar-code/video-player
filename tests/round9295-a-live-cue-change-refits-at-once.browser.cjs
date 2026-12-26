// Round 9295: a cue that changes under the player re-fits at once.
//
// The caption fit is measured once per paint, which is only correct because the line does not change under it. The one
// live edit a person can make while a cue is on screen is the timing offset, and it must repaint and re-fit in the same
// breath - otherwise the new line is drawn at the size the old one needed. This locks that path.
//
// Measured here: "Short." at the chosen 14px, then the offset shifted by -5s so a 300-character cue becomes active at the
// same moment - the bar reads the long line at 9.4px, 75px against a 109px limit. The subtitle workbench is a separate
// document and reaches the player only when its VTT is loaded, so it is not a live edit and is not asserted here.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9295-'));
  const A = path.join(dir, 'live.mp4');
  fs.copyFileSync(path.join(__dirname, 'round9218-thirty-seconds.mp4'), A);
  await p.setInputFiles('#lpFile', [A]);
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2, null, { timeout: 20000 });
  const long = 'This caption line is deliberately long enough to test the worst case a person can meet: a fast speaker, a captioner who could not break it, and a line that runs to three hundred characters so the bar has to grow tall and the fit has to shrink it when the active cue changes underneath it.';
  const vtt = 'WEBVTT\n\n00:00:00.000 --> 00:00:05.000\nShort.\n\n00:00:05.000 --> 00:00:10.000\n' + long + '\n';
  await p.evaluate(({ vtt }) => {
    const f = new File([vtt], 'live.vtt', { type: 'text/vtt' });
    const dt = new DataTransfer();
    dt.items.add(f);
    const el = document.getElementById('subFile314');
    el.files = dt.files;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, { vtt });
  await p.waitForTimeout(700);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; v.currentTime = 3; v.play().catch(() => {}); });
  await p.waitForTimeout(700);

  const read = () => p.evaluate(() => {
    const ov = document.getElementById('subOv314');
    const fb = document.getElementById('frameBox');
    return { text: (ov.textContent || '').trim().slice(0, 30), h: Math.round(ov.getBoundingClientRect().height), limit: Math.round(fb.clientHeight * 0.6), font: parseFloat(getComputedStyle(ov).fontSize) || 0, hidden: !!ov.hidden };
  });

  const short = await read();
  assert.equal(short.hidden, false, 'the short cue is on screen (' + JSON.stringify(short) + ')');
  assert.match(short.text, /^Short\./, 'and reads its own words');

  // The timing offset is the live edit: -5s brings the long cue to the moment playing now.
  const clicked = await p.evaluate(() => { const b = document.getElementById('subBack5') || document.getElementById('subBack314'); if (!b) return null; b.click(); return b.id; });
  assert.ok(clicked, 'the offset control is there (' + clicked + ')');
  await p.waitForTimeout(600);

  const after = await read();
  assert.equal(after.hidden, false, 'the bar is up after the offset change (' + JSON.stringify(after) + ')');
  assert.match(after.text, /^This caption line/, 'and reads the cue that is now active (' + JSON.stringify(after.text) + ')');
  assert.ok(after.font < short.font, 'the fit ran at once - the long line is drawn smaller than the chosen size (font ' + short.font + ' -> ' + after.font + ')');
  assert.ok(after.h <= after.limit, 'and inside the fit\'s limit (' + after.h + ' of ' + after.limit + ')');

  console.log('PASS a cue that changes under the player repaints and re-fits at once (' + after.h + 'px of a ' + after.limit + 'px limit at ' + after.font + 'px)');
});
