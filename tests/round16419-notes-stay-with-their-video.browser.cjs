// GUARD-BUDGET: 120 s
// Round 16419: a note belongs to the video it was written on, and it survives a reload.
//
// Measured on the tree at 16416 (all three cases green): two videos each kept their own note
// and their own time buttons with no bleed, a reload brought the same times back, and clearing
// a note emptied the box, the time row and that video's key in the store while the other
// video's note stayed. This is a rule a refactor can break without noticing - a shared note
// store, a stale key or a chip that outlives its line all look fine on one video - so the
// three cases are pinned here.
const assert = require('node:assert/strict');
const A = 'aaaaaaaaaaa';
const B = 'bbbbbbbbbbb';

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(({ A, B }) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: A, title: 'video A' }, { id: B, title: 'video B' }], favs: [], later: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ [A]: '[0:05] note A\n', [B]: '[0:10] note B\n' }));
  }, { A, B });
  await boot();
  await p.waitForTimeout(1200);

  const box = () => p.evaluate(() => (document.getElementById('noteBox') || {}).value || '');
  const times = () => p.evaluate(() => ((document.getElementById('noteTimes') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const store = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-notes.v1') || '{}'); } catch (e) { return 'THREW'; } });
  const open = async (i) => {
    await p.evaluate((n) => { const rows = document.querySelectorAll('#queueList .lib-open'); if (rows[n]) rows[n].click(); }, i);
    await p.waitForTimeout(1800);
  };

  // 1. Each video shows its own note and its own time buttons.
  await open(0);
  assert.ok((await box()).indexOf('note A') >= 0, 'video A shows its own note, got: ' + JSON.stringify((await box()).slice(0, 60)));
  assert.equal(await times(), '0:05', 'and its own time button');
  await open(1);
  assert.ok((await box()).indexOf('note B') >= 0, 'video B shows its own note, got: ' + JSON.stringify((await box()).slice(0, 60)));
  assert.equal(await times(), '0:10', 'and its own time button');
  assert.ok((await box()).indexOf('note A') < 0, 'and not the other video\'s note');
  await open(0);
  assert.ok((await box()).indexOf('note A') >= 0, 'coming back to A shows A\'s note again, got: ' + JSON.stringify((await box()).slice(0, 60)));
  assert.equal(await times(), '0:05', 'and A\'s time button');

  // 2. A reload brings the same times back.
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1800);
  await open(0);
  assert.ok((await box()).indexOf('note A') >= 0, 'after a reload A still has its note');
  assert.equal(await times(), '0:05', 'and the same time button');

  // 3. Clearing the note takes its chip with it, and leaves the other video alone.
  await p.evaluate(() => {
    const b = document.getElementById('noteBox');
    b.value = '';
    b.dispatchEvent(new Event('input', { bubbles: true }));
    b.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  });
  await p.waitForTimeout(1400);
  assert.equal((await box()).trim(), '', 'the box is empty after the clear');
  assert.equal(await times(), '', 'and the time row went with it');
  const status = await p.evaluate(() => ((document.getElementById('noteStatus') || {}).textContent || '').trim());
  assert.match(status, /cleared/i, 'and the card says it was cleared, got: ' + JSON.stringify(status));
  const left = await store();
  assert.ok(left && typeof left === 'object' && !(A in left), 'the cleared video has no note left in the store, got: ' + JSON.stringify(left).slice(0, 120));
  assert.ok(left && left[B] && String(left[B]).indexOf('note B') >= 0, 'and the other video keeps its own note');

  assert.deepEqual(errors, []);
  console.log('PASS round 16419: notes stay with their video, survive a reload, and a clear takes the chip too');
}).catch((e) => { console.error('FAIL: ' + String((e && e.message) || e)); process.exitCode = 1; });
