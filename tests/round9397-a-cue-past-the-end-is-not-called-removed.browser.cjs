// Round 9397: a shift that pushes a cue past the end of the video is counted, and not called a removal.
//
// The <track> path has said "N lines now start after the video ends" since round 5531; the own-subtitle path, which is
// what a local file uses, said only "Subtitles shifted by +60.0 s." while every line sat beyond a 30-second video. The
// two failures are different - a cue before the start is gone from the file, a cue after the end is still there and the
// video never reaches it - so the sentences stay apart.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1400);
  await p.setInputFiles('#subFile314', __dirname + '/f6-sync.vtt');
  await p.waitForTimeout(1200);
  const dur = await p.evaluate(() => document.getElementById('lpVideo').duration);
  assert.ok(dur > 20 && dur < 40, 'the fixture is a thirty-second video (' + dur + ')');

  const type = async (v) => {
    await p.evaluate((val) => {
      const i = document.getElementById('lpSubTypedIn');
      i.value = String(val);
      i.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('lpSubTypedGo').click();
    }, v);
    await p.waitForTimeout(500);
    return p.evaluate(() => (document.getElementById('lpSubSyncMsg') || {}).textContent || '');
  };

  // The only cue is 0.5-1.5 s. Sixty seconds later it starts after the 30-second video ends.
  const past = await type('60');
  assert.match(past, /1 line now starts after the video ends/i, 'the line says the cue is past the end: ' + past);
  assert.doesNotMatch(past, /Cues removed before the start/i, 'and does not call it removed - it is still in the file: ' + past);

  // A chip in the other direction takes it out of the video, and that is a removal, not a past-the-end.
  await type('0');
  await p.click('#lpSubMinus5');
  await p.waitForTimeout(500);
  const removed = await p.evaluate(() => (document.getElementById('lpSubSyncMsg') || {}).textContent || '');
  assert.match(removed, /Cues removed before the start:\s*1/i, 'a cue pushed before the start is a removal: ' + removed);
  assert.doesNotMatch(removed, /starts after the video ends/i, 'and is not described as past the end: ' + removed);

  // Back at zero, nothing is claimed either way.
  const zero = await type('0');
  assert.doesNotMatch(zero, /starts after the video ends|Cues removed/i, 'a shift that loses nothing claims nothing: ' + zero);

  console.log('Round 9397: past the end -> "' + past.trim() + '"; removed -> "' + removed.trim() + '"; zero -> "' + zero.trim() + '"');
  process.exit(0);
});
