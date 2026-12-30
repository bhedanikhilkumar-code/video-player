// Round 8917 (w6): the links a full queue turned away were lost twice over. The queue button's handler cleared the box, and
// then playQueueAt wrote the playing video's bare id into it - found by recording the box's value setter and reading the
// stack, which named playQueueAt rather than the handler. Measured on main: 55 links pasted into an empty queue left 50 rows
// and the box holding "75000000000", an eleven-character id, with the other four links gone.
//
// Now the tokens the cap refused stay in the box, and playQueueAt only fills a box that is empty.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, openSource }) => {
  await openSource();
  const links = [];
  for (let i = 0; i < 55; i++) links.push('https://www.youtube.com/watch?v=' + String(76000000000 + i).slice(0, 11));
  await p.evaluate((t) => { const el = document.getElementById('linkInput'); el.value = t; el.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('queueBtn').click(); }, links.join(' '));
  await p.waitForTimeout(5000);
  const after = await p.evaluate(() => ({ rows: document.querySelectorAll('#queueList > *').length, box: (document.getElementById('linkInput') || {}).value || '', toast: (document.getElementById('vpToast') || {}).textContent || '' }));
  assert.equal(after.rows, 50, 'the queue still stops at fifty: ' + after.rows);
  assert.deepEqual(after.box.trim().split(/\s+/), links.slice(50), 'the five links that did not fit are still in the box, in order: ' + after.box);
  assert.equal(after.toast, '50 videos added to queue - 5 left out - the queue holds 50 videos.', 'and the toast still names the five: ' + after.toast);

  // the line playQueueAt was there for still works: with an empty box, starting the next queued video fills it with the id
  const filled = await p.evaluate(async () => {
    document.getElementById('linkInput').value = '';
    document.getElementById('nextBtn').click();
    await new Promise((r) => setTimeout(r, 1200));
    return { box: (document.getElementById('linkInput') || {}).value || '' };
  });
  assert.match(filled.box, /^[\w-]{11}$/, 'an empty box still shows the id of the video being played: ' + filled.box);
  console.log('Round 8918: the links a full queue turned away stay in the box, and an empty box still shows what is playing');
});
