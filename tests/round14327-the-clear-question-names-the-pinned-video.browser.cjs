// Round RRRR (queue lane): the Clear queue question names the pinned video it is about to take.
// Measured on 2026-12-25: the lock chip says "Locked - clean-up chips keep it", and Clear queue asked "Clear the queue?
// 3 videos will be removed." and then wiped the pinned row, admitting it only in the toast afterwards ("1 pinned video was
// cleared too"). The wipe is deliberate (round 7393: Clear means clear, Undo restores it); what this guard holds is that
// the question names the pinned video before the person answers it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const LIB = { queue: [
    { id: 'AAAAAAAAAAA', title: 'Queue A' },
    { id: 'BBBBBBBBBBB', title: 'Queue B' },
    { id: 'CCCCCCCCCCC', title: 'Queue C' }
  ], fav: [], later: [] };
  await p.evaluate((lib) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  }, LIB);
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  const state = () => p.evaluate(() => {
    const q = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    const t = document.getElementById('vpToast');
    return {
      queue: (q.queue || []).map((x) => x.title),
      ask: (function () { const a = document.getElementById('vpAskBg'); return a ? (a.textContent || '').replace(/\s+/g, ' ').trim() : ''; })(),
      toast: (t && t.classList.contains('show')) ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''
    };
  });
  const clickRowButton = (rowIndex, re) => p.evaluate(({ rowIndex, re }) => {
    const rows = Array.prototype.slice.call(document.querySelectorAll('#queueList li'));
    const li = rows[rowIndex];
    const b = Array.prototype.slice.call(li.querySelectorAll('button')).find((x) => new RegExp(re, 'i').test(x.getAttribute('aria-label') || '') || new RegExp(re, 'i').test(x.textContent || ''));
    if (!b) return 'no button';
    b.click();
    return (b.getAttribute('aria-label') || b.textContent || '').trim();
  }, { rowIndex, re });

  // 1. no pinned row: the question says nothing about a pinned video
  await p.evaluate(() => document.getElementById('clearQueueBtn').click());
  await p.waitForTimeout(600);
  let s = await state();
  assert.ok(/Clear the queue\? 3 videos will be removed\./.test(s.ask), 'with no pinned row the question is the plain one: ' + s.ask);
  assert.ok(!/pinned/i.test(s.ask), 'and it does not mention a pinned video when there is none');
  await p.evaluate(() => { const a = document.getElementById('vpAskBg'); const c = Array.prototype.slice.call(a.querySelectorAll('button')).find((b) => /cancel/i.test(b.textContent || '')); if (c) c.click(); });
  await p.waitForTimeout(400);
  assert.deepEqual((await state()).queue, ['Queue A', 'Queue B', 'Queue C'], 'cancelling leaves the queue alone');

  // 2. one pinned row: the question names it before the person answers
  assert.equal(await clickRowButton(1, 'lock'), 'Lock in the queue: Queue B', 'the lock chip is on Queue B');
  await p.waitForTimeout(500);
  await p.evaluate(() => document.getElementById('clearQueueBtn').click());
  await p.waitForTimeout(600);
  s = await state();
  assert.ok(/3 videos will be removed/.test(s.ask), 'the question still carries the count: ' + s.ask);
  assert.ok(/including 1 pinned video\b/.test(s.ask), 'and it names the pinned video it is about to take: ' + s.ask);

  // 3. confirming still clears (the wipe is deliberate) and the toast still says what went
  await p.evaluate(() => { const a = document.getElementById('vpAskBg'); const c = Array.prototype.slice.call(a.querySelectorAll('button')).find((b) => /^clear$/i.test((b.textContent || '').trim())); if (c) c.click(); });
  await p.waitForTimeout(900);
  s = await state();
  assert.deepEqual(s.queue, [], 'Clear still clears, the pinned row included');
  assert.ok(/pinned video was cleared too/.test(s.toast), 'and the toast still names the pinned video that went: ' + s.toast);

  // 4. the question is in the page's language, not only in English
  await p.evaluate(() => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'AAAAAAAAAAA', title: 'Queue A' }], fav: [], later: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.getElementById('clearQueueBtn').click());
  await p.waitForTimeout(600);
  const hi = await state();
  assert.ok(/[\u0900-\u097F]/.test(hi.ask), 'the Clear queue question is written in the page language, not left in English: ' + hi.ask);
  assert.ok(!/videos will be removed/.test(hi.ask), 'and it does not fall back to the English sentence');

  console.log('pinclear: the Clear queue question names the pinned video before it is answered, in the page language');
});
