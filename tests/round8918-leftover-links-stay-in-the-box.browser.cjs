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
  // Guard repair (w13): the note this guard reads lives 2.2 s - a plain toast takes app-1's `showMs = ms || 2200` and
  // hideToast empties it - so the fixed 5 s sleep below read an empty note and blamed the app for it. Measured on main:
  // actual '', expected the sentence. The note is read as it paints, then the rows are waited for, and the sentence is
  // asserted from what was read.
  const toastLine = await p.evaluate(async () => {
    const end = Date.now() + 15000;
    while (Date.now() < end) {
      const t = document.getElementById('vpToast');
      const s = t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '';
      if (s && /videos added to queue/.test(s)) return s;
      await new Promise((r) => setTimeout(r, 50));
    }
    return '';
  });
  await p.waitForFunction(() => document.querySelectorAll('#queueList > *').length === 50, null, { timeout: 15000 }).catch(() => {});
  const rest = await p.evaluate(() => ({ rows: document.querySelectorAll('#queueList > *').length, box: (document.getElementById('linkInput') || {}).value || '' }));
  const after = { rows: rest.rows, box: rest.box, toast: toastLine };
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
