// Round 8906 (w6): picking a file that is not media replaces the file that was playing. Measured on main: the player goes
// from readyState 4 to 0, the toast says "1 file replaced - Undo (Alt+Z)", and the error line said only "This file is not a
// video or audio file. Choose a media file." - with no Previous or Next to step to, nothing told the person the player had
// been emptied or how to get it back. Alt+Z restores a working file at readyState 4 and clears the line.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const st = () => p.evaluate(() => ({
    ready: window.lpVideo ? window.lpVideo.readyState : -1,
    err: (document.getElementById('lpFileErr') || {}).hidden === false ? (document.getElementById('lpFileErr') || {}).textContent : '',
    nextDisabled: (document.getElementById('lpNext') || {}).disabled,
    prevDisabled: (document.getElementById('lpPrev') || {}).disabled,
  }));
  const before = await st();
  assert.ok(before.ready >= 2, 'a working file is playing before the pick: ' + JSON.stringify(before));

  await p.locator('#lpFile').setInputFiles({ name: 'notes.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video\n') });
  await p.waitForTimeout(1500);
  const after = await st();
  assert.equal(after.ready, 0, 'the pick leaves the player empty: ' + JSON.stringify(after));
  assert.equal(after.err, 'This file is not a video or audio file. Choose a media file. The file that was playing was replaced - press Alt+Z to bring it back.', 'and the error says the playing file went and how to get it back: ' + after.err);

  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(1500);
  const undone = await st();
  assert.ok(undone.ready >= 2, 'Alt+Z brings a working file back, which is what makes the sentence true: ' + JSON.stringify(undone));
  assert.equal(undone.err, '', 'and clears the error line: ' + undone.err);
  console.log('Round 8906: the not-media error names the file it replaced and the undo that brings it back');
});
