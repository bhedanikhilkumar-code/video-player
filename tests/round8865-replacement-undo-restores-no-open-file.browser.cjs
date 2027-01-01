// A remaining queue can have no open file after Remove. Undoing a replacement
// must restore that state as well as the ordered rows and their status line.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files }) => {
  const state = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const rows = [...document.querySelectorAll('#lpQueue button[data-file-index]')];
    return {
      rows: rows.map(row => row.querySelector('.file-name').textContent),
      active: rows.findIndex(row => row.getAttribute('aria-current') === 'true'),
      src: v.getAttribute('src'),
      file: v.dataset.fileName276 || null,
      hidden: v.hidden,
      paused: v.paused,
      line: document.getElementById('lpSessionMsg').textContent
    };
  });
  await pick(files.slice(0, 3));
  await p.locator('#lpQueue button[data-file-remove="0"]').click();
  const prior = await state();
  assert.deepEqual(prior.rows, ['Middle.mp4', 'Finale.mp4']);
  assert.equal(prior.active, -1);
  assert.equal(prior.src, null);
  assert.match(prior.line, /Removed Opening\.mp4.*Playback stopped\./);

  await pick([files[3]]);
  const replacement = await state();
  assert.equal(replacement.file, 'Encore.mp4');
  assert.ok(replacement.src);
  await p.locator('#vpToast .vp-undo').click();
  const restored = await state();
  assert.equal(restored.src, null, 'Undo must close the replacement source when no file was open before');
  assert.deepEqual(restored, prior, 'Undo must bring back the ordered queue, no active file, and the original status');
  // A restored queue that did have an open file still keeps its play/pause state.
  await p.locator('#lpQueue button[data-file-index="1"]').click();
  await p.waitForFunction(() => !document.getElementById('lpVideo').paused);
  await p.evaluate(() => document.getElementById('lpVideo').pause());
  const paused = await state();
  assert.equal(paused.file, 'Finale.mp4');
  assert.equal(paused.active, 1);
  assert.equal(paused.paused, true);
  await pick([files[0]]);
  await p.locator('#vpToast .vp-undo').click();
  await p.waitForFunction(() => document.getElementById('lpVideo').readyState >= 2);
  const pausedBack = await state();
  assert.deepEqual(pausedBack.rows, paused.rows);
  assert.equal(pausedBack.active, paused.active);
  assert.equal(pausedBack.file, paused.file);
  assert.equal(pausedBack.paused, true, 'Undo must not start a previously paused file');
  console.log('PASS replacement Undo restores no open file and keeps a paused file paused');
}).catch(error => { console.error(error); process.exitCode = 1; });
