// Round 10169: the storage check lists every vp- store it can name, and it repainted on vp-lib-change, on the media shelf
// and media queue events and on another tab's write - not on a playlist change, because until round 10167 there was no
// event to listen to and the card's list of names never had one. The app dispatches nine change events the card ignores;
// this registers the whole set once instead of one write site at a time.
// Observable: deleting a playlist with the card open has to move the Playlists row. One action, its own confirm, about
// 11 KB off the store - big enough that no rounding can hide it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    const items = Array.from({ length: 60 }, (_, i) => ({ id: 'id' + String(i).padStart(9, '0'), title: 'Item ' + i + ' ' + 'y'.repeat(150) }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Trip', items }]));
  });
  await boot();
  await p.waitForTimeout(1000);
  await p.evaluate(() => { const b = document.getElementById('storChkBtn'); if (b) b.click(); });
  await p.waitForTimeout(500);
  const playlistsRow = () => p.evaluate(() => {
    const panel = document.getElementById('storChkPanel');
    const row = panel && Array.from(panel.querySelectorAll('.bin-row')).find(r => /Playlists/.test(r.textContent || ''));
    const t = (panel ? panel.textContent : '').replace(/\s+/g, ' ');
    return { row: row ? (row.textContent || '').replace(/\s+/g, ' ').trim() : null, total: (t.match(/Used by this app: [0-9.]+ [KM]B/) || [''])[0] };
  });
  const before = await playlistsRow();
  assert.ok(before.row, 'the card lists the playlist store before the change: ' + JSON.stringify(before));
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#plList button')).find(x => /More actions: Trip/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(600);
  const del = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('button')).find(x => /^Delete: Trip/.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return (b.getAttribute('aria-label') || '').trim();
  });
  assert.equal(del, 'Delete: Trip', 'the playlist menu offers Delete: Trip');
  await p.waitForTimeout(700);
  const confirmed = await p.evaluate(() => {
    const bg = document.getElementById('vpAskBg');
    if (!bg) return null;
    const b = Array.from(bg.querySelectorAll('button')).find(x => (x.textContent || '').trim() === 'Delete');
    if (!b) return null;
    b.click();
    return 'Delete';
  });
  assert.equal(confirmed, 'Delete', 'and the confirmation offers Delete');
  await p.waitForTimeout(1000);
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').length);
  const after = await playlistsRow();
  assert.equal(stored, 0, 'the playlist is gone from the store: ' + stored);
  assert.notEqual(after.row, before.row, 'and the card follows it without a reload: before ' + before.row + ' / after ' + after.row);
  // and one change is one repaint: a bubbling event reaches the document listener and the window listener, so without a
  // guard the card paints twice for a single change. Counted by watching the panel replace its own rows.
  await p.evaluate(() => {
    window.__paints10169 = 0;
    const panel = document.getElementById('storChkPanel');
    const mo = new MutationObserver((records) => {
      records.forEach(r => { r.removedNodes.forEach(n => { if (n.textContent && n.textContent.indexOf('Used by this app') === 0) window.__paints10169++; }); });
    });
    mo.observe(panel, { childList: true });
    window.__mo10169 = mo;
  });
  await p.evaluate(() => { document.dispatchEvent(new Event('vp-playlists-change', { bubbles: true })); });
  await p.waitForTimeout(400);
  const paints = await p.evaluate(() => { try { window.__mo10169.disconnect(); } catch (e) {} return window.__paints10169; });
  assert.equal(paints, 1, 'one change is one repaint of the card, not two: ' + paints);
  assert.deepEqual(errors, []);
  console.log('PASS the storage check follows a playlist change, once per change');
}).catch(error => { console.error(error); process.exitCode = 1; });
