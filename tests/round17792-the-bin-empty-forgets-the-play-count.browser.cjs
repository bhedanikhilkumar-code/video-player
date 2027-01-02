// Round 17792 (w3-storage): emptying the bin forgets the play count of the rows it drops, and keeps everyone else's.
//
// vp-stats.v1.videos held a row for every video ever played and nothing removed one: pruneDays() trims the day rows to
// the last 100 days, this map had no trim at all. A row emptied out of the bin is in no list, so nothing on the page can
// reach its count again - measured on the base: remove a favourite, Empty bin, and its stats row is still there.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const ONE = 'gggggggggg1', TWO = 'gggggggggg2';
  await p.addInitScript(({ ONE, TWO }) => {
    if (localStorage.getItem('vp-17792-seeded') === '1') return;
    localStorage.setItem('vp-17792-seeded', '1');
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    const now = Date.now();
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [
      { id: ONE, title: 'Gone One', ts: now - 60000 }, { id: TWO, title: 'Stays Two', ts: now - 120000 }], later: [], hist: [], pls: [] }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 12, plays: 12, videos: { [ONE]: { plays: 9, at: now }, [TWO]: { plays: 3, at: now } } }));
  }, { ONE, TWO });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  const stats = () => p.evaluate(() => {
    const v = (JSON.parse(localStorage.getItem('vp-stats.v1') || '{}').videos) || {};
    return Object.keys(v);
  });
  assert.deepEqual((await stats()).sort(), [ONE, TWO].sort(), 'premise: both rows carry a play count');
  await p.evaluate(() => { const b = document.getElementById('lhFavs'); if (b) b.click(); });
  await p.waitForTimeout(700);
  const removed = await p.evaluate((t) => { const b = Array.from(document.querySelectorAll('#favList button')).find((x) => String(x.getAttribute('aria-label') || '') === 'Remove: ' + t); if (!b) return 'no-btn'; b.click(); return 'ok'; }, 'Gone One');
  assert.equal(removed, 'ok', 'premise: the favourite row offers Remove');
  await p.waitForTimeout(1000);
  assert.deepEqual((await stats()).sort(), [ONE, TWO].sort(), 'premise: removing a row keeps it in the bin, so its count is still reachable');
  const opened = await p.evaluate(() => { const b = document.getElementById('binBtn'); if (!b) return 'no-btn'; b.click(); return 'ok'; });
  assert.equal(opened, 'ok', 'premise: the bin opens');
  await p.waitForTimeout(700);
  const emptied = await p.evaluate(() => { const b = document.getElementById('binEmpty'); if (!b || b.hidden) return 'no-btn'; b.click(); return 'ok'; });
  assert.equal(emptied, 'ok', 'premise: the bin offers Empty bin');
  await p.waitForTimeout(1200);
  const after = await stats();
  assert.ok(!after.includes(ONE), 'the play count of a row emptied out of the bin is forgotten: ' + JSON.stringify(after));
  assert.ok(after.includes(TWO), 'a row still in a list keeps its play count: ' + JSON.stringify(after));
  // the Undo says "Bin restored", so the count it dropped comes back with it
  const undone = await p.evaluate(() => {
    const t = document.getElementById('vpToast');
    const b = t ? Array.from(t.querySelectorAll('button')).find((x) => /undo/i.test(String(x.textContent || ''))) : null;
    if (!b) return 'no-undo'; b.click(); return 'ok';
  });
  assert.equal(undone, 'ok', 'premise: emptying the bin offers its Undo');
  await p.waitForTimeout(1200);
  const back = await stats();
  assert.ok(back.includes(ONE), 'Bin restored puts the play count back with the row: ' + JSON.stringify(back));
  console.log('round17792: before=' + JSON.stringify([ONE, TWO]) + ' after empty=' + JSON.stringify(after) + ' after undo=' + JSON.stringify(back));
}).catch((e) => { console.error(e); process.exitCode = 1; });
