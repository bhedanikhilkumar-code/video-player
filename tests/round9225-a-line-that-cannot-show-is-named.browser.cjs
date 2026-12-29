// Round 9225: a subtitle file that loads but holds lines that can never show says so.
//
// "Subtitles loaded" is true and useless when one of the lines starts after the video ends or ends before it
// starts: the caption simply never appears, and nothing on screen says why, so it reads as a fault in the app
// rather than a fault in the file. The counts come from the cues the browser actually holds, which is the set
// that can be drawn.
//
// The test loads three real files against a thirty second video: one with a line at five minutes, one with a line
// that ends before it starts, and one that is clean. The first two must name what is wrong, the clean one must
// stay quiet about it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9225-'));
  const past = path.join(dir, 'past.vtt');
  const back = path.join(dir, 'back.vtt');
  const clean = path.join(dir, 'clean.vtt');
  fs.writeFileSync(past, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nin range\n\n00:05:00.000 --> 00:05:02.000\nfar past the end\n');
  fs.writeFileSync(back, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nin range\n\n00:00:03.000 --> 00:00:02.500\nends before it starts\n');
  fs.writeFileSync(clean, 'WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nin range\n\n00:00:05.000 --> 00:00:06.000\nlater\n');

  await p.setInputFiles('#lpFile', path.join(__dirname, 'round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.src && !v.hidden && v.duration > 0; }, null, { timeout: 30000 });

  const load = async (file) => {
    await p.setInputFiles('#lpSubFile', file);
    await p.waitForTimeout(1600);
    return p.evaluate(() => (document.getElementById('lpSubMsg') || {}).textContent || '');
  };

  const a = await load(past);
  assert.ok(/loaded/i.test(a), 'the file still loads (' + JSON.stringify(a) + ')');
  assert.ok(/after the video ends/i.test(a), 'and names the line that starts after the end (' + JSON.stringify(a) + ')');

  const b = await load(back);
  assert.ok(/ends before it starts/i.test(b), 'a line that ends before it starts is named (' + JSON.stringify(b) + ')');

  const c = await load(clean);
  assert.ok(!/after the video ends|ends before it starts/i.test(c), 'a clean file says nothing of the sort (' + JSON.stringify(c) + ')');
  console.log('PASS ' + JSON.stringify(a) + ' | ' + JSON.stringify(b) + ' | ' + JSON.stringify(c));
});
