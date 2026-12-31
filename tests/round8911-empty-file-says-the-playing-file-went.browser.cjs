// Round 8911 (w6): the sibling of 8909. A 0-byte pick replaces the file that was playing and the line said only "This file
// is empty (0 bytes). Choose another file." - measured on main: readyState 4 before, 0 after, and Alt+Z brings a working
// file back at readyState 4 and clears the line. With no Previous or Next to step to, nothing else told the person.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const st = () => p.evaluate(() => ({
    ready: window.lpVideo ? window.lpVideo.readyState : -1,
    err: (document.getElementById('lpFileErr') || {}).hidden === false ? (document.getElementById('lpFileErr') || {}).textContent : '',
  }));
  const before = await st();
  assert.ok(before.ready >= 2, 'a working file is playing before the pick: ' + JSON.stringify(before));

  await p.locator('#lpFile').setInputFiles({ name: 'empty.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(0) });
  /* Round 17326 (w2): the line lands a moment after the pick - measured at +1600 ms on a busy box - and the undo it promises
     arms a moment after that, so this waits for both lines to be written and for the undo to be armed before reading: the
     state the sentence is about is the armed one, and reading earlier reads a half-built screen. */
  await p.waitForFunction(() => {
    const f = document.getElementById('lpFileErr'), s = document.getElementById('lpSessionMsg');
    const armed = typeof window.__vpUndoArmed9075 === 'function' ? window.__vpUndoArmed9075() : true;
    return !!f && !f.hidden && (f.textContent || '').trim().length > 0 && !!s && (s.textContent || '').trim().length > 0 && armed;
  }, null, { timeout: 20000 });
  await p.waitForTimeout(400);
  const after = await st();
  assert.equal(after.ready, 0, 'the empty pick leaves the player empty: ' + JSON.stringify(after));
  assert.equal(after.err, 'This file is empty (0 bytes). Choose another file. The file that was playing was replaced - press Alt+Z to bring it back.', 'and the line says the playing file went and how to get it back: ' + after.err);

  await p.keyboard.press('Alt+z');
  await p.waitForTimeout(1500);
  const undone = await st();
  assert.ok(undone.ready >= 2, 'Alt+Z brings a working file back, which is what makes the sentence true: ' + JSON.stringify(undone));
  assert.equal(undone.err, '', 'and clears the line: ' + undone.err);
  console.log('Round 8911: the empty-file line names the file it replaced and the undo that brings it back');
});
