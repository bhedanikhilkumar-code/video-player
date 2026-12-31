// Round 8806: removing the file you are watching empties the player, which is right - the app says so. But it also
// left Next and Previous dead while the queue still held files, so the only way on was to hunt for a row and click
// it. Two files in the list and a dead Next is a control that lies about what is available.
const assert = require('node:assert/strict');

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  await pick([files[0], files[1], files[2]]);
  await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('button[data-file-index="1"]').click());
  await p.waitForTimeout(900);
  const playing = await p.evaluate(() => document.querySelector('#lpVideo').dataset.fileName276 || '');
  assert.equal(playing, 'Middle.mp4', 'the middle file is the one playing');

  await p.evaluate(() => document.querySelector('button[data-file-remove="1"]').click());
  await p.waitForTimeout(600);
  const afterRemove = await p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    const rows = document.querySelectorAll('#lpQueue button[data-file-index]');
    return { rows: rows.length, hasSrc: !!v.getAttribute('src'), paused: v.paused,
      nextDisabled: document.getElementById('lpNext').disabled,
      prevDisabled: document.getElementById('lpPrev').disabled };
  });
  assert.equal(afterRemove.rows, 2, 'two files are still in the queue');
  assert.equal(afterRemove.hasSrc, false, 'the player let go of the file that was removed');
  assert.equal(afterRemove.nextDisabled, false, 'Next still works, because there is still a file to move to');

  await p.evaluate(() => document.getElementById('lpNext').click());
  await p.waitForTimeout(1200);
  const moved = await p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    return { name: v.dataset.fileName276 || '', paused: v.paused, src: !!v.getAttribute('src') };
  });
  assert.ok(moved.src, 'Next opened a file from the queue');
  assert.ok(['Opening.mp4', 'Finale.mp4'].indexOf(moved.name) >= 0, `and it is one of the two that are left: "${moved.name}"`);
  assert.equal(moved.paused, false, 'and it is playing');

  assert.deepEqual(errors, []);
  console.log('PASS round 8806: after removing the file that was playing, Next still moves through the files that are left');
});
