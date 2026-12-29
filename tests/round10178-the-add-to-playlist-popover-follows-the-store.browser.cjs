// Run: node tests/round10178-the-add-to-playlist-popover-follows-the-store.browser.cjs
// Round 10178: the Add to playlist popover was built once when it opened, and each row carried the position its playlist
// had at that moment. Another tab saving a playlist reordered this tab's list under the open popover, so a row that still
// read "hindi" sat where "news" now was - and pressing it put the video into news, a playlist the popover never showed,
// while the toast named news. The rows are painted from the list now, by the funnel every playlist write already passes.
// This guard pins sequences, not counts: the popover's rows against the cards' order, the press against the named playlist.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
      { name: 'hindi', items: [{ id: 'ccccccccccc', title: 'Three' }] }
    ]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  const rows = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.pl-pop-row')).map(r => {
    const nm = r.firstChild ? (r.firstChild.textContent || '') : '';
    const n = r.querySelector('.pl-pop-n');
    return { name: nm.replace(/^\u2713\s*/, '').trim(), ticked: nm.indexOf('\u2713') === 0, count: n ? (n.textContent || '').trim() : '' };
  }));
  const names = async () => (await rows()).map(r => r.name);
  const cards = () => p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('#plList .pl-name')).map(n => (n.textContent || '').trim()));
  const store = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map(p => p.name + ':' + (p.items || []).map(x => x.id).join('+')); } catch (e) { return ['unreadable']; } });
  const toastText = () => p.evaluate(() => { const t = document.querySelector('#vpToast .vp-toast-text3391'); return t ? (t.textContent || '').trim() : ''; });
  const otherTab = (list) => p.evaluate((list) => {
    const next = JSON.stringify(list);
    localStorage.setItem('vp-playlists.v1', next);
    window.dispatchEvent(new StorageEvent('storage', { key: 'vp-playlists.v1', newValue: next }));
  }, list);
  const openPop = async () => {
    const opened = await p.evaluate(() => { const b = document.getElementById('miniPl477'); if (!b) return 'no chip'; b.click(); return 'clicked'; });
    assert.equal(opened, 'clicked', 'the add-to-playlist chip is there to click');
    await p.waitForTimeout(600);
  };

  await p.evaluate(() => { document.getElementById('linkInput').value = 'https://youtu.be/aaaaaaaaaaa'; });
  await p.click('#loadBtn');
  await p.waitForTimeout(1300);
  await p.evaluate(() => window.scrollTo(0, 3000));
  await p.waitForTimeout(900);
  await openPop();

  // 1. the popover lists what the cards list, in the cards' order
  const cardOrder1 = await cards();
  assert.deepEqual(await names(), cardOrder1, 'the popover lists the playlists in the order the cards do: ' + JSON.stringify(await names()) + ' vs ' + JSON.stringify(cardOrder1));

  // 2. the other tab saves a new playlist at the top; the open popover follows the store
  await otherTab([
    { name: 'news', items: [{ id: 'ddddddddddd', title: 'Four' }] },
    { name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
    { name: 'hindi', items: [{ id: 'ccccccccccc', title: 'Three' }] }
  ]);
  await p.waitForTimeout(900);
  const cardOrder2 = await cards();
  assert.deepEqual(cardOrder2, ['gym', 'news', 'hindi'], 'the cards took the other tab\'s playlist: ' + JSON.stringify(cardOrder2));
  assert.deepEqual(await names(), cardOrder2, 'the open popover followed the store, row for row with the cards: ' + JSON.stringify(await names()));

  // 3. a press on the row named hindi lands in hindi, and the answer names hindi
  const pressed = await p.evaluate(() => {
    const r = Array.prototype.slice.call(document.querySelectorAll('.pl-pop-row')).filter(x => (x.textContent || '').indexOf('hindi') >= 0)[0];
    if (!r) return 'no hindi row'; r.click(); return (r.textContent || '').trim();
  });
  assert.match(String(pressed), /hindi/, 'the row pressed is the one named hindi: ' + pressed);
  await p.waitForTimeout(900);
  assert.deepEqual(await store(), ['gym:bbbbbbbbbbb', 'news:ddddddddddd', 'hindi:ccccccccccc+aaaaaaaaaaa'],
    'the video landed in the playlist the row named, and in no other: ' + JSON.stringify(await store()));
  assert.match(await toastText(), /Added to "hindi"/, 'and the toast names the same playlist the row named: ' + JSON.stringify(await toastText()));

  // 4. the counts and the tick follow the other tab too
  await openPop();
  let hindiRow = (await rows()).filter(r => r.name === 'hindi')[0];
  assert.ok(hindiRow, 'the hindi row is there: ' + JSON.stringify(await rows()));
  assert.equal(hindiRow.count, '2/50', 'the row counts what hindi holds now: ' + JSON.stringify(hindiRow));
  assert.equal(hindiRow.ticked, true, 'and it ticks the video the playlist already has: ' + JSON.stringify(hindiRow));
  await otherTab([
    { name: 'news', items: [{ id: 'ddddddddddd', title: 'Four' }] },
    { name: 'gym', items: [{ id: 'bbbbbbbbbbb', title: 'Two' }] },
    { name: 'hindi', items: [{ id: 'ccccccccccc', title: 'Three' }, { id: 'aaaaaaaaaaa', title: 'One' }, { id: 'eeeeeeeeeee', title: 'Five' }] }
  ]);
  await p.waitForTimeout(900);
  hindiRow = (await rows()).filter(r => r.name === 'hindi')[0];
  assert.ok(hindiRow, 'the hindi row survived the other tab\'s save: ' + JSON.stringify(await rows()));
  assert.equal(hindiRow.count, '3/50', 'the open popover\'s count followed the other tab\'s add: ' + JSON.stringify(hindiRow));

  assert.deepEqual(errors, []);
  console.log('PASS the Add to playlist popover follows the store under it, and a press lands in the playlist the row names');
}).catch(e => { console.error(e); process.exitCode = 1; });
