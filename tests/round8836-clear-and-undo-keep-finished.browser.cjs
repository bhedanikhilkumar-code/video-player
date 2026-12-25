// Round 8836: clearing other files and restoring them do not change whether the open file has finished.
const assert = require('node:assert/strict');
const finished = 'Finished - press play to watch again.';

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const video = p.locator('#lpVideo'), status = p.locator('#lpSessionMsg');
  const rows = () => p.locator('#lpQueue .file-name').allTextContents();
  await pick([files[0], files[1]]);
  await p.locator('#lpQueue button[data-file-index="1"]').click();
  await p.waitForFunction(() => {
    const v = document.getElementById('lpVideo');
    return v.dataset.fileName276 === 'Middle.mp4' && v.readyState >= 2;
  });
  await video.evaluate(async v => {
    v.muted = true;
    v.currentTime = v.duration - 0.35;
    await v.play();
  });
  await p.waitForFunction(text => document.getElementById('lpSessionMsg').textContent === text, finished);
  const src = await video.getAttribute('src');
  await p.locator('#lpClearSel8670').click();
  assert.deepEqual(await rows(), ['Middle.mp4']);
  assert.equal(await video.getAttribute('src'), src);
  assert.equal(await video.evaluate(v => v.ended), true);
  const afterClear = await status.textContent();
  await p.locator('#vpToast .vp-undo').click();
  assert.deepEqual(await rows(), ['Opening.mp4', 'Middle.mp4']);
  assert.equal(await video.getAttribute('src'), src);
  assert.equal(await video.evaluate(v => v.ended), true);
  const afterUndo = await status.textContent();
  await video.evaluate(v => { v.currentTime = 10; });
  await p.waitForFunction(() => !document.getElementById('lpVideo').seeking && !document.getElementById('lpVideo').ended);
  assert.match(await status.textContent(), /^File 2 of 2: Middle\.mp4/, 'seeking back shows the restored row position');
  assert.deepEqual(errors, []);
  assert.deepEqual({ afterClear, afterUndo }, { afterClear: finished, afterUndo: finished }, 'queue-only Clear and Undo must preserve Finished');
  console.log('PASS round 8836: Clear other files and Undo leave the ended file finished');
});
