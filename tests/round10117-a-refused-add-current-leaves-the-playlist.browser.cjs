// Run: node tests/round10117-a-refused-add-current-leaves-the-playlist.browser.cjs
// Round 10117: "Add current video" pushed the video onto the playlist, saved, repainted, and on a refused write only skipped
// its two sentences - the playlist the card drew held one more video than the store did, and it was gone at the next open.
// An add grows the store, but the refusal is injected on the key so the test does not depend on how full the device is.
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
  const load = async () => {
    await p.evaluate(() => { document.getElementById('linkInput').value = 'https://youtu.be/aaaaaaaaaaa'; });
    await p.click('#loadBtn');
    await p.waitForTimeout(1300);
  };
  const openBox = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').indexOf('Show the videos in this playlist: Mix') >= 0)[0];
      if (b) b.click();
    });
    await p.waitForFunction(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid]').length > 0, null, { timeout: 5000 });
    await p.waitForTimeout(900);
  };
  const closeBox = async () => {
    await p.evaluate(() => {
      const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
        .filter(x => (x.getAttribute('aria-label') || '').indexOf('Hide the videos in this playlist: Mix') >= 0)[0];
      if (b) b.click();
    });
    await p.waitForTimeout(300);
  };
  // the card's own count, read from the Videos opener's label: "Videos (2 - Show the videos in this playlist: Mix"
  const cardCount = () => p.evaluate(() => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList button'))
      .filter(x => (x.getAttribute('aria-label') || '').indexOf('videos in this playlist: Mix') >= 0)[0];
    const m = b && /Videos \((\d+)/.exec((b.getAttribute('aria-label') || '').trim());
    return m ? Number(m[1]) : -1;
  });
  const rows = () => p.evaluate(() => document.querySelectorAll('#plList .plv-box .plv-row[data-vid]').length);
  const stored = () => p.evaluate(() => { try { const a = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); return (a[0] && a[0].items || []).map(x => x.id); } catch (e) { return ['unreadable']; } });
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent.trim());
  const addCurrent = async () => {
    await p.evaluate(() => {
      const sel = document.getElementById('plPick');
      if (sel) { sel.value = '0'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    });
    await p.waitForTimeout(200);
    await p.click('#plAddCurBtn');
    await p.waitForTimeout(600);
  };
  const refuseWrites = () => p.evaluate(() => {
    if (!window.__setItem10117) window.__setItem10117 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-playlists.v1') throw new Error('QuotaExceededError'); return window.__setItem10117.call(this, k, v); };
  });
  const allowWrites = () => p.evaluate(() => { if (window.__setItem10117) Storage.prototype.setItem = window.__setItem10117; });

  await load();
  await refuseWrites();
  await addCurrent();
  assert.deepEqual(await stored(), ['bbbbbbbbbbb'], 'a refused add leaves the store as it was: ' + JSON.stringify(await stored()));
  assert.equal(await cardCount(), 1, 'and the card counts the one video the playlist holds: ' + await cardCount());
  await openBox();
  assert.equal(await rows(), 1, 'and the playlist still shows the one video it holds: ' + await rows());
  assert.match(await msg(), /Could not save/, 'and the refusal is named: ' + JSON.stringify(await msg()));

  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await openBox();
  assert.equal(await rows(), 1, 'the playlist after the refusal matches what a reload shows: ' + await rows());

  await allowWrites();
  await load();
  await closeBox();
  await addCurrent();
  assert.deepEqual(await stored(), ['bbbbbbbbbbb', 'aaaaaaaaaaa'], 'with room the add lands: ' + JSON.stringify(await stored()));
  await openBox();
  assert.equal(await rows(), 2, 'and the playlist shows both videos: ' + await rows());

  assert.deepEqual(errors, []);
  console.log('PASS a refused add current leaves the playlist as it was, and an add that lands still adds');
}).catch(e => { console.error(e); process.exitCode = 1; });
