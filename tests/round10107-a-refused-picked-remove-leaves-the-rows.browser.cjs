// Run: node tests/round10107-a-refused-picked-remove-leaves-the-rows.browser.cjs
// Round 10107: the playlist bar's Remove took the picked rows out of their playlists and repainted, and on a refused write
// only returned - the Videos box showed them gone while the store still held them, and the picks were cleared too. A removal
// shrinks the store, so a fill cannot refuse it; the refusal is injected on the playlists key.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, plMany333: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'One' }, { id: 'bbbbbbbbbbb', title: 'Two' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const openBox = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => /^Show the videos in this playlist: Mix$/.test((x.getAttribute('aria-label') || '').trim()))[0];
      if (b) b.click();
    });
    await p.waitForFunction(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid]').length > 0, null, { timeout: 5000 });
    await p.waitForTimeout(900);
  };
  const rows = () => p.evaluate(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid]').length);
  const stored = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return (a[0] && a[0].items || []).map(x => x.id); } catch (e) { return ['unreadable']; } });
  const pickedCount = () => p.evaluate(() => ((document.getElementById('plManyCount333') || {}).textContent || '').trim());
  const pickedRows = () => p.evaluate(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid].q-picked').length);
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const pickFirst = async () => {
    await p.evaluate(() => { const b = document.querySelector('#plList .plv-box .plv-row[data-vid] .pl-pick-box333'); if (b) b.click(); });
    await p.waitForTimeout(300);
  };
  const remove = async () => { await p.evaluate(() => { const b = document.getElementById('plManyRm333'); if (b) b.click(); }); await p.waitForTimeout(600); };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10107) window.__setItem10107 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10107.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10107) Storage.prototype.setItem = window.__setItem10107; });

  await openBox();
  assert.equal(await rows(), 2, 'the box opens on both rows: ' + await rows());
  await pickFirst();
  assert.match(await pickedCount(), /^1 picked$/, 'one row is picked: ' + JSON.stringify(await pickedCount()));

  await refuseWrites();
  await remove();
  assert.deepEqual(await stored(), ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'a refused remove leaves the store as it was: ' + JSON.stringify(await stored()));
  assert.equal(await rows(), 2, 'and the box still shows both rows: ' + await rows());
  assert.equal(await pickedRows(), 1, 'and the pick is still there to retry with: ' + await pickedRows());
  assert.match(await msg(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await msg()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await openBox();
  assert.equal(await rows(), 2, 'the box after the refusal matches what a reload shows: ' + await rows());

  await allowWrites();
  await pickFirst();
  await remove();
  assert.deepEqual(await stored(), ['bbbbbbbbbbb'], 'with room the remove lands: ' + JSON.stringify(await stored()));
  assert.equal(await rows(), 1, 'and the box shows one row: ' + await rows());

  assert.deepEqual(errors, []);
  console.log('PASS a refused picked remove leaves the rows, and a remove that lands still removes');
}).catch(e => { console.error(e); process.exitCode = 1; });
