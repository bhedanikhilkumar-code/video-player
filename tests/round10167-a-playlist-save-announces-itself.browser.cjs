// Round 10167: every other store a person builds tells the page when it changed - saveLib dispatches vp-lib-change, the
// ratings dispatch vp-rate-changed, the media shelf and queue have their own - and savePlaylists announced nothing. A
// store whose changes cannot be announced cannot be followed by any surface: the storage check's Playlists row, the
// backup reminder and anything else that wants to know a playlist moved all read the store at boot and stay blind.
// This is the contract test for that: a real save through the card's own Pin chip has to raise vp-playlists-change.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear(); sessionStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Trip', items: [{ id: 'id000000001', title: 'One' }, { id: 'id000000002', title: 'Two' }] }]));
  });
  await boot();
  await p.waitForTimeout(1000);
  await p.evaluate(() => {
    window.__plEvt = 0;
    document.addEventListener('vp-playlists-change', () => { window.__plEvt++; });
    window.addEventListener('vp-playlists-change', () => { window.__plEvt++; });
  });
  const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0]);
  const clicked = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#plList button')).find(x => /Pin: Trip/.test(x.getAttribute('aria-label') || ''));
    if (!b) return null;
    b.click();
    return (b.getAttribute('aria-label') || '').trim();
  });
  assert.ok(clicked, 'the playlist card offers its Pin chip');
  await p.waitForTimeout(800);
  const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]')[0]);
  const events = await p.evaluate(() => window.__plEvt);
  assert.equal(after.pinned, true, 'the save landed: the playlist is pinned in the store');
  assert.notEqual(JSON.stringify(before), JSON.stringify(after), 'and the store really changed');
  assert.ok(events > 0, 'so the save announced itself with vp-playlists-change; the page saw ' + events + ' of them');
  assert.deepEqual(errors, []);
  console.log('PASS a playlist save announces itself');
}).catch(error => { console.error(error); process.exitCode = 1; });
