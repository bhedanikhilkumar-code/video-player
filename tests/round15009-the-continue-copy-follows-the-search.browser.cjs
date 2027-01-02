// Round 15009 (w11): the Continue-watching copy ignores the search, because its rows are not the rows the helper reads.
//
// libSearchShown5638 reads "li[data-vid]" to learn which rows a card is drawing. The Continue-watching card's rows carry
// data-libvid instead (round 5629 gave them that name on purpose, so the long-press sheet leaves them alone), so the helper
// found no rows, answered null, and libSearchNarrow5638 handed the whole list back: with two unfinished videos and a search
// that hid both, the copy said "Continue watching list copied" over two hidden rows.
//
// The same helper decides the queue's and the text export's view, so the repair is in it: a row is a row under either name.
// The refusal is repaired with it - with rows in the store but none on screen, the sentence names the filter instead of
// telling the person to watch something new.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const hist = [{ id: 'vid99600001', title: 'Seen one', ts: Date.now(), t: 60, dur: 600 },
                { id: 'vid99600002', title: 'Seen two', ts: Date.now() - 90000, t: 120, dur: 600 }];
  await p.evaluate((H) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: H }));
  }, hist);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1400);
  const rows = await p.evaluate(() => document.querySelectorAll('#continueList li[data-libvid]').length);
  assert.equal(rows, 2, 'the card draws the two unfinished videos, got: ' + rows);
  const press = async () => {
    await p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      const e = document.getElementById('libError'); if (e) { e.textContent = ''; e.hidden = true; }
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const b = document.getElementById('contCopyBtn');
      const d = b && b.closest('details'); if (d) d.open = true;
      if (b) b.click();
    });
    await p.waitForTimeout(800);
    return p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const e = document.getElementById('libError');
      return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
               err: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '' };
    });
  };
  // 1. the search hides every row: the copy says why, and does not claim it copied two hidden videos
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(600);
  const hidden = await p.evaluate(() => Array.prototype.filter.call(document.querySelectorAll('#continueList li[data-libvid]'), (li) => li.style.display !== 'none').length);
  assert.equal(hidden, 0, 'the search hides every Continue-watching row');
  const hiddenSay = await press();
  assert.equal((hiddenSay.err || hiddenSay.toast), 'The filters hide every video - nothing to save.',
    'the refusal names the filter, got: ' + JSON.stringify(hiddenSay));
  assert.ok(!/copied/.test(hiddenSay.toast), 'and it does not claim the hidden rows were copied, got: ' + JSON.stringify(hiddenSay));
  // 2. nothing hidden: the same button still copies the card
  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  const shownSay = await press();
  assert.equal(shownSay.toast, 'Continue watching list copied',
    'with the search cleared the copy still runs, got: ' + JSON.stringify(shownSay));
  console.log('PASS round 15009: the Continue-watching copy follows the search and names the filter when it is empty');
});
