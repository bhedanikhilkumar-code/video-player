// A saved position for a media link is kept with the length the file had when it was saved, and
// cleanMediaProgress347 judges it against that stored length. A file that is shorter now passes that
// check, and the resume path clamped the position to the live end - so pressing Play ended the video
// while the box said "Saved position restored. Press Play when ready." The live length decides now:
// a position that no longer fits is dropped and the box says why.
// Round 9452.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot, origin }) => {
  const url = origin + '/tests/round9377-three-second-silence.mp4';

  // The shelf row, and a position saved when the file was twenty times longer than it is now.
  await p.evaluate((u) => {
    localStorage.setItem('vp-media-shelf346.v1', JSON.stringify([{ url: u, name: 'Fixture clip' }]));
    localStorage.setItem('vp-media-progress347.v1', JSON.stringify([{ url: u, time: 45, duration: 60 }]));
    const prefs = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
    prefs.mediaResume347 = true;
    localStorage.setItem('vp-prefs.v1', JSON.stringify(prefs));
  }, url);
  await boot();
  await p.evaluate(() => document.dispatchEvent(new Event('vp-media-shelf346-change')));
  await p.waitForFunction(() => {
    const ul = document.getElementById('mediaResumeRows347');
    return !!ul && !!ul.querySelector('button');
  }, null, { timeout: 30000 });

  const before = await p.evaluate(() => ({
    btn: document.querySelector('#mediaResumeRows347 button').textContent.trim(),
    listed: document.querySelector('#mediaResumeRows347 li p').textContent.trim()
  }));
  assert.equal(before.btn, 'Resume at 0:45', 'the row offers the saved place (' + before.btn + ')');

  await p.evaluate(() => document.querySelector('#mediaResumeRows347 button').click());
  await p.waitForFunction(() => lpVideo.duration > 0, null, { timeout: 30000 });
  await p.waitForTimeout(1200);

  const after = await p.evaluate(() => ({
    msg: document.getElementById('mediaResumeMsg347').textContent.trim(),
    at: lpVideo.currentTime,
    dur: lpVideo.duration,
    store: localStorage.getItem('vp-media-progress347.v1'),
    rows: document.querySelectorAll('#mediaResumeRows347 li').length
  }));
  assert.ok(after.dur > 0 && after.dur < 45, 'the file is shorter than the saved position (' + after.dur + ')');
  assert.notEqual(after.msg, 'Saved position restored. Press Play when ready.', 'the box does not claim a restore it did not make (' + after.msg + ')');
  assert.equal(after.msg, 'That saved position no longer fits this file - it starts from the beginning.', 'it says why (' + after.msg + ')');
  assert.ok(after.at < 1, 'and the video was not pushed to its end (' + after.at + ' of ' + after.dur + ')');
  assert.equal(after.store, '[]', 'the position that no longer fits is gone (' + after.store + ')');
  assert.equal(after.rows, 0, 'and the row that offered it is gone too (' + after.rows + ')');
});
