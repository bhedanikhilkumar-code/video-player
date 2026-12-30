// Round 15066 (w11): the history card's per-day chips save the rows the search hid.
//
// Each day group in Recently watched carries "Copy day" and "Save day as playlist", and both work from a list of ids
// snapshotted when the group was drawn. The search hides rows afterwards, so with every row of today hidden both chips still
// saved today's videos: "Save day as playlist" made a playlist called Today with two videos the card was not showing.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  const now = Date.now();
  const hist = [{ id: 'vid99210001', title: 'Seen one', ts: now, t: 60, dur: 600 },
                { id: 'vid99210002', title: 'Seen two', ts: now - 60000, t: 90, dur: 600 }];
  const seed = async () => {
    await p.evaluate((H) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: H }));
    }, hist);
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(1400);
  };
  const press = async (sel) => {
    const hit = await p.evaluate((s) => {
      const btn = document.querySelector(s);
      if (!btn) return false;
      const t = document.getElementById('vpToast'); if (t) t.textContent = '';
      const e = document.getElementById('libError'); if (e) { e.textContent = ''; e.hidden = true; }
      try { if (window.vpExpandSection) window.vpExpandSection('library'); } catch (err) {}
      const d = btn.closest('details'); if (d) d.open = true;
      btn.click();
      return true;
    }, sel);
    await p.waitForTimeout(900);
    const out = await p.evaluate(() => {
      const t = document.getElementById('vpToast');
      const e = document.getElementById('libError');
      let pls = [];
      try { pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); } catch (x) { pls = 'ERR'; }
      return { toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
               err: e ? (e.textContent || '').replace(/\s+/g, ' ').trim() : '',
               playlists: Array.isArray(pls) ? pls.map((q) => ({ n: q.name, c: (q.items || []).length })) : pls };
    });
    return { hit, ...out };
  };
  await seed();
  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(700);
  const shown = await p.evaluate(() => Array.prototype.filter.call(document.querySelectorAll('#histList li[data-vid]'), (li) => li.style.display !== 'none').length);
  assert.equal(shown, 0, 'the search hides every history row');
  const saved = await press('.hist-day-p');
  assert.equal(saved.hit, true, 'the day chip is there to press');
  assert.deepEqual(saved.playlists, [], 'no playlist is built from rows the card is hiding, got: ' + JSON.stringify(saved));
  assert.equal((saved.err || saved.toast), 'The filters hide every video - nothing to save.',
    'the refusal names the filter, got: ' + JSON.stringify(saved));
  // the other side: with the search cleared the day chip still saves the day
  await p.fill('#libSearch', '');
  await p.waitForTimeout(700);
  const ok = await press('.hist-day-p');
  assert.deepEqual(ok.playlists, [{ n: 'Today', c: 2 }], 'with the search cleared the day is saved, got: ' + JSON.stringify(ok));
  console.log('PASS round 15066: the day chips follow the search');
});
