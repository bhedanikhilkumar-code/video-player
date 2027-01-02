// Run: node tests/round10151-merge-and-split-undos-read-their-write.browser.cjs
// Round 10151: Merge into and Split already read their own save on the action, and their Undos read it too - but a refusal only
// returned, so the card showed the merge undone (or the split undone) while the store still held it, and nothing was said. Same
// question as the nine Undos before these, one step further from the buttons everyone tests.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([
        { name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'Zeta' }, { id: 'bbbbbbbbbbb', title: 'Alpha' }, { id: 'ccccccccccc', title: 'Mike' }] },
        { name: 'Other', items: [{ id: 'ddddddddddd', title: 'Delta' }] }
      ]));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(300);
  };
  await seed();
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const store = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name + ':' + x.items.map(y => y.id).join(',')); } catch (e) { return ['unreadable']; } });
  // Round 16158 (lane w27): the refusal is read on the line the app writes it to - the playlist card's own #plMsg -
  // not from the whole page, which answers "is this string anywhere" and cannot say which line spoke. Measured on
  // the base: #plMsg and #vpToast both carry "Could not save: browser storage is full or blocked...", so the page
  // read could be satisfied by a toast while the card's own line said nothing.
  const said = () => p.evaluate(() => ((document.getElementById('plMsg') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  const openMenu = async (name) => {
    await p.evaluate((n) => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').trim() === 'More actions: ' + n)[0];
      if (b) b.click();
    }, name);
    await p.waitForTimeout(400);
  };
  const runItem = async (plName, label, askValue) => {
    await openMenu(plName);
    const r = await p.evaluate((l) => {
      const b = Array.prototype.slice.call(document.querySelectorAll('button')).filter(x => (x.textContent || '').trim() === l)[0];
      if (!b) return 'missing';
      b.click(); return 'clicked';
    }, label);
    assert.equal(r, 'clicked', 'the menu item "' + label + '" is there to click');
    if (askValue !== undefined) {
      await p.waitForSelector('#vpAskBg .vp-ask-in', { timeout: 5000 });
      await p.fill('#vpAskBg .vp-ask-in', String(askValue));
      await p.evaluate(() => {
        const b = Array.prototype.slice.call(document.querySelectorAll('#vpAskBg .vp-ask-row .chip')).filter(x => /^Save$/i.test((x.textContent || '').trim()))[0];
        if (b) b.click();
      });
    }
    await p.waitForTimeout(800);
  };
  const undo = async () => { await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); }); await p.waitForTimeout(800); };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10151) window.__setItem10151 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10151.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10151) Storage.prototype.setItem = window.__setItem10151; });
  const rowsFor = async (name) => {
    await p.evaluate((n) => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').indexOf('Show the videos in this playlist: ' + n) >= 0)[0];
      if (b) b.click();
    }, name);
    await p.waitForTimeout(1100);
    return p.evaluate((n) => {
      const li = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item')).filter(x => (x.textContent || '').indexOf(n) >= 0)[0];
      const box = li && li.querySelector('.plv-box');
      return box ? Array.prototype.slice.call(box.querySelectorAll('.plv-row[data-vid]')).map(r => r.getAttribute('data-vid')) : [];
    }, name);
  };
  const cardNames = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList button'))
    .map(b => (b.getAttribute('aria-label') || '').trim()).filter(l => /^Delete: /.test(l)).map(l => l.replace(/^Delete: /, '')));

  // Merge into: Mix merges into Other.
  await seed();
  let before = await store();
  await runItem('Mix', 'Merge into', 'Other');
  const merged = await store();
  assert.notDeepEqual(merged, before, 'Merge into: the merge lands while the device has room (' + JSON.stringify(merged) + ')');
  await undo();
  assert.deepEqual(await store(), before, 'Merge into: with room its Undo puts the store back (' + JSON.stringify(await store()) + ')');

  await runItem('Mix', 'Merge into', 'Other');
  const mergedAgain = await store();
  await refuseWrites();
  await undo();
  assert.deepEqual(await store(), mergedAgain, 'Merge into: a refused Undo leaves the store where the merge left it (' + JSON.stringify(await store()) + ')');
  assert.match(await said(), /Could not save/, 'Merge into: and the refusal is named');
  const otherRows = await rowsFor('Other');
  const otherStored = (await store()).filter(x => x.indexOf('Other:') === 0)[0].split(':')[1].split(',').filter(Boolean);
  assert.deepEqual(otherRows, otherStored, 'Merge into: and the target playlist shows the videos the store holds (' + JSON.stringify(otherRows) + ' vs ' + JSON.stringify(otherStored) + ')');

  // Split: Mix splits into Mix + part 2.
  await allowWrites();
  await seed();
  before = await store();
  await runItem('Mix', 'Split', 2);
  const split = await store();
  assert.notDeepEqual(split, before, 'Split: the split lands while the device has room (' + JSON.stringify(split) + ')');
  await undo();
  assert.deepEqual(await store(), before, 'Split: with room its Undo puts the store back (' + JSON.stringify(await store()) + ')');

  await runItem('Mix', 'Split', 2);
  const splitAgain = await store();
  await refuseWrites();
  await undo();
  assert.deepEqual(await store(), splitAgain, 'Split: a refused Undo leaves the store where the split left it (' + JSON.stringify(await store()) + ')');
  assert.match(await said(), /Could not save/, 'Split: and the refusal is named');
  await allowWrites();
  const card = await cardNames();
  const storedNames = (await store()).map(x => x.split(':')[0]);
  assert.deepEqual(card, storedNames, 'Split: and the card lists the playlists the store holds (' + JSON.stringify(card) + ' vs ' + JSON.stringify(storedNames) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS Merge into and Split read their write on Undo, and a refused restore says so');
}).catch(e => { console.error(e); process.exitCode = 1; });
