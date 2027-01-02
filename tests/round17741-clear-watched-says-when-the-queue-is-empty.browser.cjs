// GUARD-BUDGET: 240 s
// Round 17741 (w29): the queue's Clear watched is asked with an empty queue and a history full of watched rows, and it
// answered "No watched videos before the current one." - a sentence about a playing row that is not there. Measured
// through the UI on the base: queue emptied with Clear queue, three watched rows left in history, chip pressed, store
// unchanged and that line beside it. The chip now answers the empty queue with its own line, and the other two branches
// stay word for word: rows in the queue with nothing watched above the playing one still say the old line, and a real
// clear still removes the row and offers Undo.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const IDS = ['dQw4w9WgXcQ', 'aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd'];
  const read = () => p.evaluate(() => {
    const l = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return { queue: (l.queue || []).length, hist: (l.hist || []).length, done: (l.hist || []).filter((r) => r && r.done).length };
  });
  const say = () => p.evaluate(() => { const e = document.getElementById('libError'); return e && !e.hidden ? String(e.textContent || '').trim() : ''; });
  // The undo record's key is the string UNDO_KEEP13900 holds, not the name of the variable that holds it.
  const undo = () => p.evaluate(() => { try { const s = sessionStorage.getItem('vp-undo-keep.v1'); return s ? JSON.parse(s).msg : null; } catch (e) { return null; } });
  const press = (id) => p.evaluate((i) => { const b = document.getElementById(i); if (b) b.click(); }, id);
  const killDialog = (src) => p.evaluate((re) => {
    const rx = new RegExp(re, 'i');
    const ds = Array.from(document.querySelectorAll('[role=dialog]:not([hidden])'));
    for (const d of ds) {
      const btns = Array.from(d.querySelectorAll('button, [role=button], a'));
      const t = btns.find((b) => rx.test((b.textContent || '').trim()));
      if (t) { t.click(); return (t.textContent || '').trim(); }
    }
    return null;
  }, src);
  const fresh = async () => {
    await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); });
    await p.reload();
    await p.waitForTimeout(2200);
    await killDialog('^keep english$');
    await p.waitForTimeout(300);
  };
  const watchOne = async (id) => {
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + id);
    await press('loadBtn');
    await p.waitForTimeout(1100);
    await press('watchedBtn');
    await p.waitForTimeout(400);
  };
  const addWatched = async (n) => {
    for (let i = 0; i < n; i++) await watchOne(IDS[i]);
  };
  const queueOne = async (id) => {
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + id);
    await press('queueBtn');
    await p.waitForTimeout(600);
  };
  const addQueued = async (from, n) => {
    for (let i = from; i < from + n; i++) {
      await p.fill('#linkInput', 'https://www.youtube.com/watch?v=' + IDS[i]);
      await press('queueBtn');
      await p.waitForTimeout(500);
    }
  };

  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); });
  await boot();
  await p.waitForTimeout(1100);
  await killDialog('^keep english$');
  await p.waitForTimeout(300);

  // Case 1 - a real clear still clears and still offers Undo. The row is watched in history and then queued again, which
  // is the shape round 16168 measured: a queue row the history holds as done.
  // The watched row is queued behind two rows it does not share, so it is not the row playing now: a row that is playing
  // is skipped by the chip, and a one-row queue would prove nothing about the clear.
  await watchOne(IDS[3]);
  await queueOne(IDS[0]);
  await queueOne(IDS[1]);
  await queueOne(IDS[3]);
  const beforeReal = await read();
  assert.equal(beforeReal.queue, 3, 'premise: three rows in the queue, the watched one last, got ' + JSON.stringify(beforeReal));
  await press('clearPlayedBtn');
  await p.waitForTimeout(900);
  const afterReal = await read();
  assert.ok(afterReal.queue < beforeReal.queue, 'a real clear must remove the watched row: ' + JSON.stringify(beforeReal) + ' -> ' + JSON.stringify(afterReal));
  assert.ok(await undo(), 'and it must offer Undo, got none');

  // Case 2 - rows in the queue with nothing watched above the playing one keeps the old line.
  await fresh();
  await addQueued(0, 3);
  const q2 = await read();
  assert.equal(q2.queue, 3, 'premise: three rows in the queue, got ' + JSON.stringify(q2));
  await press('clearPlayedBtn');
  await p.waitForTimeout(900);
  const said2 = await say();
  assert.equal(said2, 'No watched videos before the current one.', 'the not-watched-above branch keeps its own line, got "' + said2 + '"');
  assert.equal((await read()).queue, 3, 'and it removes nothing');
  assert.equal(await undo(), null, 'and offers no Undo');

  // Case 3 - an empty queue with watched rows in history says the queue is empty, not that nothing is before the current one.
  await fresh();
  await addWatched(3);
  const before3 = await read();
  assert.equal(before3.queue, 0, 'premise: the watched loads leave the queue empty, got ' + JSON.stringify(before3));
  assert.ok(before3.done >= 3, 'premise: three watched rows in history, got ' + JSON.stringify(before3));
  await press('clearPlayedBtn');
  await p.waitForTimeout(900);
  const said3 = await say();
  assert.equal(said3, 'Nothing in the queue to clear.', 'an empty queue is answered as an empty queue, got "' + said3 + '"');
  assert.deepEqual(await read(), before3, 'and the store is untouched');
  assert.equal(await undo(), null, 'and there is no Undo to offer over a clear that removed nothing');

  console.log('PASS clear watched: real clear removes and offers Undo, the not-watched branch keeps its line, the empty queue says so');
});
