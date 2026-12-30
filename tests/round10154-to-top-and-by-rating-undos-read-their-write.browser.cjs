// Run: node tests/round10154-to-top-and-by-rating-undos-read-their-write.browser.cjs
// Round 10154: the last two Undos on the playlist card's More menu read the write and only returned on a refusal - To top (the
// playlist order) and By rating (the item order). The card showed the old order while the store kept the new one, and nothing was
// said. Same shape as the four Undos closed in the last two rounds, on the two orders this card has.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  const seed = async () => {
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([
        { name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'Zeta' }, { id: 'bbbbbbbbbbb', title: 'Alpha' }, { id: 'ccccccccccc', title: 'Mike' }] },
        { name: 'Second', items: [{ id: 'ddddddddddd', title: 'Delta' }] }
      ]));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
      localStorage.setItem('vp-rate.v1', JSON.stringify({ aaaaaaaaaaa: 1, bbbbbbbbbbb: 5, ccccccccccc: 3 }));
    });
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(300);
  };
  await seed();
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const items = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); const m = a.filter(x => x.name === 'Mix')[0]; return m ? m.items.map(y => y.id) : []; } catch (e) { return ['unreadable']; } });
  const order = () => p.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]') || []).map(x => x.name); } catch (e) { return ['unreadable']; } });
  // Round 15504 (w4): a save refusal is said on a named line, not across the page. Measured with a write refused:
  // the sentence lands in #plMsg (the playlist hint) and #vpToast; #dvMsg, #rtMsg and #libError stay empty. A
  // whole-page read answers "is this string anywhere", which a What's-new row or a help card would satisfy with no
  // refusal shown, and it cannot say which line spoke.
  const said = () => p.evaluate(() => ['plMsg', 'vpToast', 'dvMsg', 'rtMsg', 'libError'].map((id) => {
    const e = document.getElementById(id);
    return e && !e.hidden ? (e.innerText || '').trim() : '';
  }).filter(Boolean).join(' | '));
  const openMenu = async (name) => {
    await p.evaluate((n) => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').trim() === 'More actions: ' + n)[0];
      if (b) b.click();
    }, name);
    await p.waitForTimeout(400);
  };
  const runItem = async (plName, label) => {
    await openMenu(plName);
    const r = await p.evaluate((args) => {
      // the menu this opening made belongs to this playlist's row, so the click is scoped to that row's own menu
      const row = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item'))
        .filter(li => Array.prototype.slice.call(li.querySelectorAll('button')).some(b => (b.getAttribute('aria-label') || '').trim() === 'Delete: ' + args.n))[0];
      const scope = row || document;
      const b = Array.prototype.slice.call(scope.querySelectorAll('button')).filter(x => (x.textContent || '').trim() === args.l)[0];
      if (!b) return 'missing';
      b.click(); return 'clicked';
    }, { n: plName, l: label });
    assert.equal(r, 'clicked', 'the menu item "' + label + '" is there to click for ' + plName);
    await p.waitForTimeout(800);
  };
  const undo = async () => { await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (b) b.click(); }); await p.waitForTimeout(800); };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10154) window.__setItem10154 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10154.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10154) Storage.prototype.setItem = window.__setItem10154; });
  const cardOrder = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList button'))
    .map(b => (b.getAttribute('aria-label') || '').trim()).filter(l => /^Delete: /.test(l)).map(l => l.replace(/^Delete: /, '')));
  const boxOrder = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').indexOf('Show the videos in this playlist: Mix') >= 0)[0];
      if (b) b.click();
    });
    await p.waitForTimeout(1100);
    return p.evaluate(() => {
      const li = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item')).filter(x => (x.textContent || '').indexOf('Mix') >= 0)[0];
      const box = li && li.querySelector('.plv-box');
      return box ? Array.prototype.slice.call(box.querySelectorAll('.plv-row[data-vid]')).map(r => r.getAttribute('data-vid')) : [];
    });
  };

  // By rating: Mix sorted best rated first, then undone.
  await seed();
  let before = await items();
  await runItem('Mix', 'By rating');
  const sorted = await items();
  assert.notDeepEqual(sorted, before, 'By rating: the sort lands while the device has room (' + JSON.stringify(sorted) + ')');
  await undo();
  assert.deepEqual(await items(), before, 'By rating: with room its Undo puts the items back (' + JSON.stringify(await items()) + ')');

  await runItem('Mix', 'By rating');
  const sortedAgain = await items();
  await refuseWrites();
  await undo();
  assert.deepEqual(await items(), sortedAgain, 'By rating: a refused Undo leaves the store sorted (' + JSON.stringify(await items()) + ')');
  assert.match(await said(), /Could not save/, 'By rating: and the refusal is named');
  assert.deepEqual(await boxOrder(), sortedAgain, 'By rating: and the box shows the order the store holds (' + JSON.stringify(await boxOrder()) + ')');

  // To top: Second moved above Mix, then undone.
  await allowWrites();
  await seed();
  before = await order();
  await runItem('Second', 'To top');
  const moved = await order();
  assert.notDeepEqual(moved, before, 'To top: the move lands while the device has room (' + JSON.stringify(moved) + ')');
  await undo();
  assert.deepEqual(await order(), before, 'To top: with room its Undo puts the order back (' + JSON.stringify(await order()) + ')');

  await runItem('Second', 'To top');
  const movedAgain = await order();
  const cardAfterMove = await cardOrder();
  await refuseWrites();
  await undo();
  assert.deepEqual(await order(), movedAgain, 'To top: a refused Undo leaves the store in the moved order (' + JSON.stringify(await order()) + ')');
  assert.match(await said(), /Could not save/, 'To top: and the refusal is named');
  assert.deepEqual(await cardOrder(), cardAfterMove, 'To top: and the card still lists the playlists in the order the move left (' + JSON.stringify(await cardOrder()) + ' vs ' + JSON.stringify(cardAfterMove) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS To top and By rating read their write on Undo, each under its own name');
}).catch(e => { console.error(e); process.exitCode = 1; });
