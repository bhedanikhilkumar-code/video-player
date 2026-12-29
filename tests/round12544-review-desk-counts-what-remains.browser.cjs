// Round 12544: the review desk counted a card another tab deleted, so it said "Card 1 of 3" over a two-card session.
//
// Measured: three due cards seeded, the review started ("Card 1 of 3"), then the card under review deleted from the store as
// another tab would. The desk moved to the next card (Q2) and its own due line said "2 due now", while the progress line still
// read "Card 1 of 3" - the two lines on the same card disagreed, and one of them was counting cards that no longer exist.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'dQw4w9WgXcQ', title: 'fixture video' }], later: [], favs: [], hist: [], playlists: [] }));
    localStorage.setItem('vp-recall.v1', JSON.stringify([
      { key: 'k1', q: 'Q1', a: 'A1', video: '', title: '', t: 0, due: 0, step: 0 },
      { key: 'k2', q: 'Q2', a: 'A2', video: '', title: '', t: 0, due: 0, step: 0 },
      { key: 'k3', q: 'Q3', a: 'A3', video: '', title: '', t: 0, due: 0, step: 0 }
    ]));
  });
  await boot();
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const c = document.getElementById('reviewDesk261'); if (c) c.open = true; });
  await p.waitForTimeout(300);
  const started = await p.evaluate(() => { const b = document.getElementById('rvStart261'); if (!b) return 'no button'; if (b.disabled) return 'disabled'; b.click(); return 'started'; });
  assert.equal(started, 'started', 'the review started: ' + JSON.stringify(started));
  await p.waitForTimeout(500);
  const atStart = await p.evaluate(() => (document.getElementById('rvProgress261') || {}).textContent || '');
  assert.ok(/of 3/.test(atStart), 'three cards to begin with: ' + JSON.stringify(atStart));

  // Another tab deletes the card being reviewed.
  await p.evaluate(() => {
    const all = JSON.parse(localStorage.getItem('vp-recall.v1'));
    const rest = all.filter(x => x.key !== 'k1');
    localStorage.setItem('vp-recall.v1', JSON.stringify(rest));
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-recall.v1', newValue: JSON.stringify(rest) }));
  });
  await p.waitForTimeout(800);
  const due = await p.evaluate(() => (document.getElementById('rvDue261') || {}).textContent || '');
  const prog = await p.evaluate(() => (document.getElementById('rvProgress261') || {}).textContent || '');
  const q = await p.evaluate(() => (document.getElementById('rvQ261') || {}).textContent || '');
  assert.equal(q, 'Q2', 'the desk moved to the next card: ' + JSON.stringify(q));
  assert.ok(/2 due now/.test(due), 'the card counts two cards left: ' + JSON.stringify(due));
  assert.ok(!/of 3/.test(prog), 'the progress line does not count the deleted card: ' + JSON.stringify(prog));
  assert.ok(/of 2/.test(prog), 'it counts the two that remain: ' + JSON.stringify(prog));
  assert.deepEqual(errors, []);
  console.log('PASS the review desk counts the cards that remain');
}).catch(e => { console.error(e); process.exitCode = 1; });
