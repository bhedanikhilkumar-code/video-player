// Round 9396: a shift that takes a cue out of the video says so, in the local-file path too.
//
// The <track> path's line has named the lost cues since round 8152 ("Cues removed before the start: 1"), and the save
// chips say it too - but the own-subtitle path, which is what a local file uses, said only "Subtitles shifted by
// -3.0 s." A person whose only cue vanished read that and had nothing telling them the line was gone rather than late.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.setInputFiles('#lpFile', __dirname + '/round9218-thirty-seconds.mp4');
  await p.waitForTimeout(1200);
  await p.setInputFiles('#subFile314', __dirname + '/f6-sync.vtt');
  await p.waitForTimeout(1200);
  // The fixture's only cue starts at 0.5 s.
  const before = await p.evaluate(() => window.__vpSubVtt314());
  assert.match(before, /00:00:00\.500 --> 00:00:01\.500/, 'the cue is where the fixture puts it: ' + JSON.stringify(before.slice(0, 50)));

  // A chip first: -5 s takes the cue out of the video.
  await p.click('#lpSubMinus5');
  await p.waitForTimeout(500);
  const chip = await p.evaluate(() => ({
    row: document.getElementById('lpSubSyncVal').textContent.trim(),
    msg: (document.getElementById('lpSubSyncMsg') || {}).textContent || '',
    vtt: window.__vpSubVtt314(),
  }));
  assert.doesNotMatch(chip.vtt, /-->/, 'the cue is gone from the file (' + JSON.stringify(chip.vtt.slice(0, 40)) + ')');
  assert.match(chip.msg, /Cues removed before the start:\s*1/i, 'and the line says a cue was removed, not only that the timing moved: ' + chip.msg);
  assert.match(chip.msg, /-5\.0 s/, 'while still naming the new timing: ' + chip.msg);

  // And the typed box, same file, back to zero and then a typed shift that loses it again.
  await p.evaluate(() => {
    const i = document.getElementById('lpSubTypedIn');
    i.value = '0';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('lpSubTypedGo').click();
  });
  await p.waitForTimeout(400);
  await p.evaluate(() => {
    const i = document.getElementById('lpSubTypedIn');
    i.value = '-3';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('lpSubTypedGo').click();
  });
  await p.waitForTimeout(500);
  const typed = await p.evaluate(() => (document.getElementById('lpSubSyncMsg') || {}).textContent || '');
  assert.match(typed, /Cues removed before the start:\s*1/i, 'the typed shift says it too: ' + typed);

  // A shift that loses nothing must not claim a loss.
  await p.evaluate(() => {
    const i = document.getElementById('lpSubTypedIn');
    i.value = '2';
    i.dispatchEvent(new Event('input', { bubbles: true }));
    document.getElementById('lpSubTypedGo').click();
  });
  await p.waitForTimeout(500);
  const safe = await p.evaluate(() => (document.getElementById('lpSubSyncMsg') || {}).textContent || '');
  assert.doesNotMatch(safe, /Cues removed/i, 'a shift that keeps every cue says nothing about losing one: ' + safe);

  console.log('Round 9396: chip said "' + chip.msg.trim() + '", typed said "' + typed.trim() + '", safe shift said "' + safe.trim() + '"');
  process.exit(0);
});
