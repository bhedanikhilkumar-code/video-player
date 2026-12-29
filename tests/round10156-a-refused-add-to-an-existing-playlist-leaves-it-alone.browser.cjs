// Run: node tests/round10156-a-refused-add-to-an-existing-playlist-leaves-it-alone.browser.cjs
// Round 10156: the add-to-playlist popover's row adds the playing video to a playlist that already exists. On a refused write it
// only skipped its toast, so the video was in the playlist the card drew while the store kept it out, and the row's own "n/50"
// count went up over a store that did not move. The popover's create path and the row's own remove were both repaired; this is the
// path between them, and it is the one a person meets every time they file a video.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const stored = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return (a[0] && a[0].items || []).map(x => x.id); } catch (e) { return ['unreadable']; } });
  // Round 15451 (w4): a save refusal is said on a named line, not across the page. Measured on this tree with a
  // write refused: the sentence lands in #plMsg (the playlist hint) and #vpToast, and #dvMsg, #rtMsg and #libError
  // stay empty - so the old whole-page read was answering "is this string anywhere", which a What's-new row or a help
  // card would satisfy with no refusal shown at all.
  const said = () => p.evaluate(() => ['plMsg', 'vpToast', 'dvMsg', 'rtMsg', 'libError'].map((id) => {
    const e = document.getElementById(id);
    return e && !e.hidden ? (e.innerText || '').trim() : '';
  }).filter(Boolean).join(' | '));
  const openPop = async () => {
    await p.evaluate(() => { document.getElementById('linkInput').value = 'https://youtu.be/aaaaaaaaaaa'; });
    await p.click('#loadBtn');
    await p.waitForTimeout(1300);
    await p.evaluate(() => window.scrollTo(0, 3000));
    await p.waitForTimeout(900);
    const opened = await p.evaluate(() => { const b = document.getElementById('miniPl477'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
    assert.equal(opened, 'clicked', 'the add-to-playlist chip is there to click');
    await p.waitForTimeout(600);
  };
  const popCount = () => p.evaluate(() => { const n = document.querySelector('.pl-pop-row .pl-pop-n'); return n ? (n.textContent || '').trim() : ''; });
  const clickRow = async () => {
    const r = await p.evaluate(() => { const b = document.querySelector('.pl-pop-row'); if (!b) return 'no row'; b.click(); return 'clicked'; });
    assert.equal(r, 'clicked', 'the playlist row in the popover is there to click');
    await p.waitForTimeout(700);
  };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10156) window.__setItem10156 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10156.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10156) Storage.prototype.setItem = window.__setItem10156; });
  const openBox = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').indexOf('Show the videos in this playlist: Mix') >= 0)[0];
      if (b) b.click();
    });
    await p.waitForTimeout(1100);
    return p.evaluate(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid]').length);
  };

  await openPop();
  assert.equal(await popCount(), '1/50', 'the row counts the one video the playlist holds: ' + await popCount());
  await refuseWrites();
  await clickRow();
  assert.deepEqual(await stored(), ['bbbbbbbbbbb'], 'a refused add leaves the store as it was: ' + JSON.stringify(await stored()));
  assert.match(await said(), /Could not save/, 'and the refusal is named');
  assert.equal(await openBox(), 1, 'and the playlist still shows the one video it holds: ' + await openBox());

  await allowWrites();
  await openPop();
  assert.equal(await popCount(), '1/50', 'the row still counts one after the refusal: ' + await popCount());
  await clickRow();
  assert.deepEqual(await stored(), ['bbbbbbbbbbb', 'aaaaaaaaaaa'], 'with room the add lands: ' + JSON.stringify(await stored()));
  assert.equal(await openBox(), 2, 'and the playlist shows both videos: ' + await openBox());

  assert.deepEqual(errors, []);
  console.log('PASS a refused add to an existing playlist leaves it alone, and an add that lands still adds');
}).catch(e => { console.error(e); process.exitCode = 1; });
