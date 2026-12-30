// Round 14356 (queue lane): the queue row's own controls, measured on 2026-12-25 and pinned so no lane can quietly break
// them. Nothing in the page changes: every case below was measured true first.
//   - Move up on the first row is disabled, and on a later row it is not;
//   - Remove takes the row out and the toast carries an Undo chip (separate from the Dismiss button) that puts it back
//     where it was;
//   - the lock chip's own label flips to "Locked - clean-up chips keep it" and its toast says the same.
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
    const undo = t ? t.querySelector('button.vp-undo') : null;
    const dismiss = t ? t.querySelector('#vpToastClose') : null;
    return {
      queue: (q.queue || []).map((x) => x.title),
      toast: (t && t.classList.contains('show')) ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
      undo: undo ? (undo.textContent || '').trim() : '',
      dismiss: dismiss ? (dismiss.getAttribute('aria-label') || '') : ''
    };
  });
  const rowButton = (i, re) => p.evaluate(({ i, re }) => {
    const li = Array.prototype.slice.call(document.querySelectorAll('#queueList li'))[i];
    const b = Array.prototype.slice.call(li.querySelectorAll('button')).find((x) => new RegExp(re, 'i').test(x.getAttribute('aria-label') || '') || new RegExp(re, 'i').test(x.textContent || ''));
    if (!b) return { found: false };
    const out = { found: true, disabled: !!b.disabled, aria: b.getAttribute('aria-label') || '' };
    b.click();
    return out;
  }, { i, re });

  const first = await rowButton(0, 'move up');
  assert.equal(first.found, true, 'the first row carries a Move up chip');
  assert.equal(first.disabled, true, 'and it is disabled there, because there is nothing above it');
  const second = await rowButton(1, 'move up');
  assert.equal(second.disabled, false, 'a later row can be moved up');

  let s = await state();
  assert.deepEqual(s.queue, ['Queue B', 'Queue A', 'Queue C'], 'Move up on the second row puts it above the first');

  const rm = await rowButton(1, 'remove');
  assert.equal(rm.aria, 'Remove: Queue A', 'the Remove chip names the row it removes');
  s = await state();
  assert.deepEqual(s.queue, ['Queue B', 'Queue C'], 'Remove takes that row out');
  assert.equal(s.undo, 'Undo (Alt+Z)', 'the toast carries an Undo chip of its own');
  assert.equal(s.dismiss, 'Dismiss', 'and a separate Dismiss button, so the two are not the same control');

  await p.evaluate(() => { const t = document.getElementById('vpToast'); const u = t.querySelector('button.vp-undo'); if (u) u.click(); });
  await p.waitForTimeout(800);
  s = await state();
  assert.deepEqual(s.queue, ['Queue B', 'Queue A', 'Queue C'], 'Undo puts the row back where it was');

  // the toast queue shows one note at a time, so the lock note is only read after the Undo note has left
  await p.evaluate(async () => {
    const t = document.getElementById('vpToast');
    for (let i = 0; i < 120; i++) {
      if (!(t && t.classList.contains('show') && (t.textContent || '').trim())) return;
      await new Promise((r) => setTimeout(r, 100));
    }
  });
  const lock = await rowButton(1, 'lock');
  assert.equal(lock.aria, 'Lock in the queue: Queue A', 'the lock chip names the row it locks');
  await p.waitForTimeout(600);
  const after = await p.evaluate(() => {
    const li = Array.prototype.slice.call(document.querySelectorAll('#queueList li'))[1];
    const b = Array.prototype.slice.call(li.querySelectorAll('button')).find((x) => /lock/i.test(x.getAttribute('aria-label') || ''));
    const t = document.getElementById('vpToast');
    return { aria: b ? b.getAttribute('aria-label') : '', toast: (t && t.classList.contains('show')) ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '' };
  });
  assert.equal(after.aria, 'Locked - clean-up chips keep it: Queue A', 'the chip says it is locked now, and still names its row');
  assert.ok(/Locked in the queue - clean-up chips keep it\./.test(after.toast), 'and the toast says the same: ' + after.toast);

  console.log('rowctl: the queue row\'s Move up, Remove with its own Undo, and the lock chip all say what they do');
});
