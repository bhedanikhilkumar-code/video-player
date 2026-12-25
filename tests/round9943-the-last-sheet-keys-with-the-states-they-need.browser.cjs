// Round 9943 (worker 5): the last five keys in the shortcuts sheet, each with the state it needs.
//
// The press sweep could not settle these because of the state, not the key. Given the state, every one of them works:
//
//   Home   with a 120-second video open and the playhead at 60s: 60 -> 0
//   End    the same: 60 -> 119, a second before the end, which is what the sheet says
//   .      one frame forward: 60 -> 60.033 (a frame at 30fps)
//   ,      one frame back: 60 -> 59.967
//   Y      with a subtitle file loaded through the app's own input, the visible chip #lpSubOff flips
//          "Subtitles: on" -> "Subtitles: off" -> "Subtitles: on"
//   |      clicks the subtitle file input, counted once per press
//   :      clicks the file picker, counted once per press
//
// The fixture is a real 120-second video because a three-second one cannot show a frame step or leave the playhead
// anywhere for Home and End to move from - which is why round 9941 named these keys instead of calling them silent.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), cp = require('node:child_process');
require('./round538-harness.cjs')(async ({ p }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp9943-')), demo = path.join(dir, 'long.mp4');
  cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=640x360:rate=12',
    '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '120', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '36',
    '-c:a', 'aac', '-y', demo]);
  await p.locator('#lpFile').setInputFiles({ name: 'Long.mp4', mimeType: 'video/mp4', buffer: fs.readFileSync(demo) });
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 40000 });
  await p.waitForTimeout(800);
  const now = () => p.evaluate(() => Math.round(window.lpVideo.currentTime * 1000) / 1000);
  const pressAt60 = async (key) => {
    await p.evaluate(() => { window.lpVideo.currentTime = 60; document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
    await p.waitForTimeout(250);
    await p.keyboard.press(key);
    await p.waitForTimeout(350);
    return now();
  };

  assert.equal(await pressAt60('Home'), 0, 'Home goes to the start');
  const end = await pressAt60('End');
  assert.ok(end > 115 && end < 120, 'End goes to a second before the end (' + end + ' of 120)');
  const fwd = await pressAt60('Period');
  assert.ok(Math.abs(fwd - 60) > 0.01 && Math.abs(fwd - 60) < 0.5, 'the full stop steps one frame forward (' + fwd + ' from 60)');
  const back = await pressAt60('Comma');
  assert.ok(Math.abs(back - 60) > 0.01 && Math.abs(back - 60) < 0.5, 'the comma steps one frame back (' + back + ' from 60)');

  // Y: the own-subtitle chip a person actually sees.
  const srt = '1\n00:00:00,000 --> 00:00:02,000\nHello line one\n\n2\n00:00:02,000 --> 00:00:04,000\nSecond line\n';
  await p.locator('#lpSubFile').setInputFiles({ name: 'subs.srt', mimeType: 'application/x-subrip', buffer: Buffer.from(srt) });
  await p.waitForTimeout(1200);
  const chip = () => p.evaluate(() => { const c = document.getElementById('lpSubOff'); return c ? { pressed: c.getAttribute('aria-pressed'), text: (c.textContent || '').trim() } : null; });
  const y0 = await chip();
  assert.ok(y0 && y0.pressed === 'true', 'premise: own subtitles start on (' + JSON.stringify(y0) + ')');
  await p.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('KeyY'); await p.waitForTimeout(500);
  assert.equal((await chip()).pressed, 'false', 'Y turns own subtitles off');
  await p.keyboard.press('KeyY'); await p.waitForTimeout(500);
  assert.equal((await chip()).pressed, 'true', 'and Y turns them back on');

  // The two keys that open a chooser: counted on the input itself, since a picker cannot open in a headless page.
  await p.evaluate(() => { window.__clicks9943 = { sub: 0, pick: 0 }; const s = document.getElementById('lpSubFile'); if (s) s.addEventListener('click', () => window.__clicks9943.sub++); const f = document.getElementById('lpFile'); if (f) f.addEventListener('click', () => window.__clicks9943.pick++); document.activeElement && document.activeElement.blur && document.activeElement.blur(); });
  await p.keyboard.press('Shift+Backslash'); await p.waitForTimeout(300);
  assert.equal((await p.evaluate(() => window.__clicks9943.sub)), 1, 'the pipe key opens the subtitle file chooser');
  await p.keyboard.press('Shift+Semicolon'); await p.waitForTimeout(300);
  assert.equal((await p.evaluate(() => window.__clicks9943.pick)), 1, 'the colon key opens the file chooser');

  console.log('ok: Home 60->0, End 60->' + end + ', frame steps 60->' + fwd + ' and 60->' + back + ', Y flips the own-subtitle chip, pipe and colon open their choosers');
});
