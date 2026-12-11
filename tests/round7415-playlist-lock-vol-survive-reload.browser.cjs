// A playlist's Lock and its saved volume were dropped every time the app rebuilt the playlist from storage, so the
// lock the user set was gone after a reload (and the next playlist save wiped it from storage for good).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({ qcur: null, queue: [], hist: [], favs: [], later: [] }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'LK7415', lock: true, vol: 50, items: [{ id: 'lka00000001', title: 'First' }, { id: 'lka00000002', title: 'Second' }] }]));
  });
  await boot();
  const out = await p.evaluate(async () => {
    const chips = [...document.querySelectorAll('button')].map(b => b.getAttribute('aria-label') || '');
    const lockLabel = chips.find(l => /Lock/.test(l) && /: LK7415$/.test(l)) || '';
    const pin = [...document.querySelectorAll('button')].find(b => /Pin: LK7415$/.test(b.getAttribute('aria-label') || ''));
    if (!pin) return { why: 'no pin chip for the playlist', lockLabel };
    pin.click();
    await new Promise(r => setTimeout(r, 400));
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    return { lockLabel, stored: pls[0] || {} };
  });
  assert.ok(!out.why, out.why);
  assert.match(out.lockLabel, /Locked/, 'the playlist is still locked after a reload: ' + out.lockLabel);
  assert.equal(out.stored.lock, true, 'and the lock is still in storage: ' + JSON.stringify(out.stored));
  assert.equal(out.stored.vol, 50, 'the saved playlist volume survived too: ' + JSON.stringify(out.stored));
  assert.deepEqual(errors, []);
  console.log('PASS a playlist keeps its Lock and saved volume across a reload');
}).catch(e => { console.error(e); process.exitCode = 1; });
