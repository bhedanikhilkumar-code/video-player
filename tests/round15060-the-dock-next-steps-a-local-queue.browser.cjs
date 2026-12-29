// GUARD-BUDGET: 90 s - measured against a 5 s default; it builds a three-file queue and steps it four times.
// Run: node tests/round15060-the-dock-next-steps-a-local-queue.browser.cjs
// Round 15060 (w16): the mini player's Next and Previous chips pressed the link queue's own chips and nothing else, so
// with a local file queue they did nothing to it and the app answered "The queue is empty." over a queue of three -
// showLibErr also expands the library card, so a dock press scrolled the page to a library error that was not true.
//
// The guard drives a real three-file local queue and holds four things: the dock's Next steps to the next file, the
// dock's Previous steps back, the last file's Next does nothing, and no queue message appears at any of the four.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, boot }) => {
  const base = fixture();
  const mk = (name) => ({ name, mimeType: base.mimeType, buffer: base.buffer });

  const read = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const err = document.getElementById('libError');
    const toasts = Array.from(document.querySelectorAll('[class*="toast"], #toast'))
      .map((e) => String(e.textContent || '').trim()).filter(Boolean);
    return {
      file: v && v.dataset ? v.dataset.fileName276 || '' : '',
      libError: err ? String(err.textContent || '').trim() : null,
      libErrorHidden: err ? !!err.hidden : null,
      lpNextDisabled: document.getElementById('lpNext') ? document.getElementById('lpNext').disabled : null,
      toasts,
    };
  });
  const waitName = (name) => p.waitForFunction((x) => {
    const v = document.getElementById('lpVideo');
    return !!(v && v.dataset && v.dataset.fileName276 === x);
  }, name, { timeout: 20000 }).catch((e) => {
    throw new Error('round15060: the player never opened ' + name + ', so the state read below is not about that file: ' + e.message);
  });
  const noFalseMessage = (r, what) => {
    const said = (r.libError || '').toLowerCase();
    assert.ok(!/queue is empty|last video in the queue/.test(said), 'after ' + what + ' the app said "' + r.libError + '", which is not true of a queue of three');
    assert.ok(!r.toasts.some((t) => /queue is empty|last video in the queue/i.test(t)), 'after ' + what + ' a note said the queue was empty: ' + JSON.stringify(r.toasts));
  };

  await boot();
  await p.locator('#lpFile').setInputFiles([mk('one.mp4'), mk('two.mp4'), mk('three.mp4')]);
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await waitName('one.mp4');
  await p.waitForTimeout(300);
  let r = await read();
  assert.equal(r.file, 'one.mp4', 'premise: the pick opens the first file, got "' + r.file + '"');
  assert.equal(r.lpNextDisabled, false, 'premise: the card has a next file to step to');
  noFalseMessage(r, 'the pick');

  // 1. the dock's Next steps the local queue
  await p.evaluate(() => document.getElementById('miniNext').click());
  await waitName('two.mp4');
  await p.waitForTimeout(300);
  r = await read();
  assert.equal(r.file, 'two.mp4', 'the dock Next opens the next file, got "' + r.file + '"');
  noFalseMessage(r, 'the dock Next');

  // 2. and again, to the last file
  await p.evaluate(() => document.getElementById('miniNext').click());
  await waitName('three.mp4');
  await p.waitForTimeout(300);
  r = await read();
  assert.equal(r.file, 'three.mp4', 'the dock Next opens the last file, got "' + r.file + '"');
  assert.equal(r.lpNextDisabled, true, 'premise: the last file has no next file, so the card chip is disabled');
  noFalseMessage(r, 'the dock Next at the last file');

  // 3. at the end the dock Next does nothing, and says nothing
  await p.evaluate(() => document.getElementById('miniNext').click());
  await p.waitForTimeout(500);
  r = await read();
  assert.equal(r.file, 'three.mp4', 'the dock Next at the last file changes nothing, got "' + r.file + '"');
  noFalseMessage(r, 'the dock Next pressed at the end');

  // 4. the dock's Previous steps back
  await p.evaluate(() => document.getElementById('miniPrev').click());
  await waitName('two.mp4');
  await p.waitForTimeout(300);
  r = await read();
  assert.equal(r.file, 'two.mp4', 'the dock Previous steps back to the file before it, got "' + r.file + '"');
  noFalseMessage(r, 'the dock Previous');

  console.log('PASS round15060: the dock Next and Previous step a local file queue like the card chips, stop at the end, and never claim the queue is empty');
});
