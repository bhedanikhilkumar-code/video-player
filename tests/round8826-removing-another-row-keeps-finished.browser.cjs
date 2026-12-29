// Round 8826: editing the queue must not replace the finished message for the unchanged, ended file.
const assert = require('node:assert/strict');
const finished = 'Finished - press play to watch again.';

require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const video = p.locator('#lpVideo');
  const status = p.locator('#lpSessionMsg');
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
  await p.locator('#lpQueue button[data-file-remove="0"]').click();
  assert.equal(await p.locator('#lpQueue .file-name').count(), 1, 'the other row was removed');
  assert.equal(await video.getAttribute('src'), src, 'the ended file stayed open');
  assert.equal(await video.evaluate(v => v.ended), true, 'it is still at its end');
  const afterRemove = await status.textContent();

  // Seek away so the finished message no longer applies. This guard runs even on the old code.
  await video.evaluate(v => { v.currentTime = 10; });
  await p.waitForFunction(() => !document.getElementById('lpVideo').seeking && !document.getElementById('lpVideo').ended);
  assert.match(await status.textContent(), /^File 1 of 1: Middle\.mp4/, 'seeking back shows the new queue position');
  assert.deepEqual(errors, []);
  assert.equal(afterRemove, finished, 'removing another row must not erase the finished message');
  console.log('PASS round 8826: removing another row keeps Finished until the viewer seeks back');
});
