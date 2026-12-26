// Pick many's Favourite picked and Save picked chips rebuilt each picked queue row as {id, title}, so a pinned queue
// row lost its pin and note on the way into Favourites or Watch later.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      qcur: null, hist: [], favs: [], later: [],
      queue: [{ id: 'pkq00000001', title: 'Pinned queued', pin: true, why: 'must keep' }, { id: 'pkq00000002', title: 'Plain queued' }]
    }));
  });
  await boot();
  const favOut = await p.evaluate(async () => {
    const all = document.getElementById('qPickAllBtn');
    const fav = document.getElementById('qPickFavBtn');
    if (!all || !fav) return { why: 'no Pick all or Favourite picked chip' };
    all.click();
    await new Promise(r => setTimeout(r, 200));
    fav.click();
    await new Promise(r => setTimeout(r, 400));
    return { favs: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').favs || [] };
  });
  assert.ok(!favOut.why, favOut.why);
  const fav = favOut.favs.find(x => x.id === 'pkq00000001');
  assert.ok(fav, 'the picked row reached favourites: ' + JSON.stringify(favOut.favs));
  assert.equal(fav.pin, true, 'the pin survives into favourites: ' + JSON.stringify(fav));
  assert.equal(fav.why, 'must keep', 'the note survives into favourites: ' + JSON.stringify(fav));

  const laterOut = await p.evaluate(async () => {
    document.getElementById('qPickAllBtn').click();
    await new Promise(r => setTimeout(r, 200));
    document.getElementById('qPickLaterBtn').click();
    await new Promise(r => setTimeout(r, 400));
    return { later: JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || [] };
  });
  const parked = laterOut.later.find(x => x.id === 'pkq00000001');
  assert.ok(parked, 'the picked row reached Watch later: ' + JSON.stringify(laterOut.later));
  assert.equal(parked.pin, true, 'the pin survives into Watch later: ' + JSON.stringify(parked));
  assert.equal(parked.why, 'must keep', 'the note survives into Watch later: ' + JSON.stringify(parked));
  assert.deepEqual(errors, []);
  console.log('PASS Favourite picked and Save picked keep a pinned row pinned');
}).catch(e => { console.error(e); process.exitCode = 1; });
