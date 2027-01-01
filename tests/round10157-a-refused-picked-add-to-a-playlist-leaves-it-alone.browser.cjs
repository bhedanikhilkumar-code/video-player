// Run: node tests/round10157-a-refused-picked-add-to-a-playlist-leaves-it-alone.browser.cjs
// Round 10157: the popover's row has two branches. The single one was repaired last round; the picked batch beside it had the same
// shape - it pushed what fitted, saved, and gated only its toast, so a refused write left the picked rows in the playlist the card
// draws while the store kept them out. Same entry point, same popover, one branch over.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, plMany333: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Mix', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
      { name: 'Source', items: [{ id: 'aaaaaaaaaaa', title: 'One' }, { id: 'ccccccccccc', title: 'Three' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const stored = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); const m = a.filter(x => x.name === 'Mix')[0]; return m ? m.items.map(x => x.id) : ['unreadable']; } catch (e) { return ['unreadable']; } });
  // Round 15464 (w4): a save refusal is said on a named line, not across the page. Measured with a write refused:
  // the sentence lands in #plMsg (the playlist hint) and #vpToast; #dvMsg, #rtMsg and #libError stay empty. A
  // whole-page read answers "is this string anywhere", which a What's-new row or a help card would satisfy with no
  // refusal shown, and it cannot say which line spoke.
  const said = () => p.evaluate(() => ['plMsg', 'vpToast', 'dvMsg', 'rtMsg', 'libError'].map((id) => {
    const e = document.getElementById(id);
    return e && !e.hidden ? (e.innerText || '').trim() : '';
  }).filter(Boolean).join(' | '));
  const openBox = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').indexOf('Show the videos in this playlist: Source') >= 0)[0];
      if (b) b.click();
    });
    await p.waitForTimeout(1100);
    return p.evaluate(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid]').length);
  };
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
      return box ? box.querySelectorAll('.plv-row[data-vid]').length : -1;
    }, name);
  };
  const pickAll = async () => {
    await p.evaluate(() => { const b = document.getElementById('plManyAll333'); if (b) b.click(); });
    await p.waitForTimeout(300);
  };
  const openPop = async () => {
    await p.evaluate(() => { const b = document.getElementById('plManyPl333'); if (b) b.click(); });
    await p.waitForTimeout(600);
    assert.equal(await p.evaluate(() => document.querySelectorAll('.pl-pop').length), 1, 'the popover opens from the bar');
  };
  const popCount = () => p.evaluate(() => { const n = document.querySelector('.pl-pop-row .pl-pop-n'); return n ? (n.textContent || '').trim() : ''; });
  const clickRow = async () => {
    const r = await p.evaluate(() => { const b = document.querySelector('.pl-pop-row'); if (!b) return 'no row'; b.click(); return 'clicked'; });
    assert.equal(r, 'clicked', 'the playlist row in the popover is there to click');
    await p.waitForTimeout(700);
  };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10157) window.__setItem10157 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10157.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10157) Storage.prototype.setItem = window.__setItem10157; });

  assert.equal(await openBox(), 2, 'the source box starts on the two videos it holds');
  await pickAll();
  await openPop();
  assert.equal(await popCount(), '1/50', 'the Mix row counts the one video Mix holds: ' + await popCount());
  await refuseWrites();
  await clickRow();
  assert.deepEqual(await stored(), ['bbbbbbbbbbb'], 'a refused batch add leaves the store as it was: ' + JSON.stringify(await stored()));
  assert.equal(await rowsFor('Mix'), 1, 'and the target playlist still shows the one video it holds: ' + await rowsFor('Mix'));
  assert.match(await said(), /Could not save/, 'and the refusal is named');

  await allowWrites();
  await openBox();
  await pickAll();
  await openPop();
  await clickRow();
  assert.deepEqual(await stored(), ['bbbbbbbbbbb', 'aaaaaaaaaaa', 'ccccccccccc'], 'with room the batch add lands: ' + JSON.stringify(await stored()));

  assert.deepEqual(errors, []);
  console.log('PASS a refused picked add to a playlist leaves it alone, and a batch add that lands still adds');
}).catch(e => { console.error(e); process.exitCode = 1; });
