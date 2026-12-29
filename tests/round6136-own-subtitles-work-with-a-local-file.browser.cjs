/* Round 6136 (w2): the own-subtitle feature was dead for local files. The overlay and the cue store
   are driven by one tick, and that tick was called only from the YouTube player's time loop - so with
   a local file playing, picking a subtitle file ran the change handler with no current video, returned
   silently, and nothing happened: no line on screen, no chips, no message. Measured before the fix:
   the tick was called 10 times in 2.5s on the YouTube path and 0 times with a local file playing, and
   driving it by hand with an id made the same file load ("Subtitles loaded: probe.srt (2 lines)").
   The local video drives it now, keyed by the file's own identity. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('./round445-harness.cjs')(async ({ p, pick, files, origin }) => {
  const srt = '/tmp/round6136.srt';
  fs.writeFileSync(srt, '1\n00:00:00,000 --> 00:00:04,000\nFirst line\n\n2\n00:00:04,000 --> 00:00:08,000\nSecond line\n');
  await p.goto(origin + '/?v=dQw4w9WgXcQ&cb=6136');
  await p.waitForFunction(() => window.__vpMainOk325 && !document.getElementById('controls').hidden);
  await pick(files.slice(0, 1));
  await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && v.readyState >= 1; });
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.muted = true; v.play().catch(() => {}); });
  await p.waitForTimeout(800);

  await p.setInputFiles('#subFile314', srt);
  await p.waitForTimeout(900);
  const loaded = await p.evaluate(() => ({
    msg: (document.getElementById('subMsg314') || {}).textContent || '',
    chips: [...document.querySelectorAll('#sub314Row button')].filter((b) => !b.hidden).map((b) => b.id),
  }));
  assert.match(loaded.msg, /Subtitles loaded: round6136\.srt \(2 lines\)/, 'the subtitle file is accepted and reported: ' + JSON.stringify(loaded.msg));
  assert.ok(loaded.chips.includes('subOff314'), 'the subtitle chips appear once a file is loaded: ' + JSON.stringify(loaded.chips));

  // and the line is on screen while the video plays through the first cue
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 1.0; });
  await p.waitForTimeout(600);
  const line = await p.evaluate(() => { const o = document.getElementById('subOv314'); return o && !o.hidden ? o.textContent : ''; });
  assert.equal(line, 'First line', 'the cue is painted over the local video: ' + JSON.stringify(line));
  console.log('Round 6136 own subtitles: a local file loads its subtitle file, shows its chips and paints the cue');
});
