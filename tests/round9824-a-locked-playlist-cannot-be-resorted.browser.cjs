// Run: node tests/round9824-a-locked-playlist-cannot-be-resorted.browser.cjs
// Round 9824 (playlists lane): every chip that rewrites a playlist's order refuses on a locked list - Reverse order,
// Shuffle order, Sort A-Z, By length, By rating, Keep first, Split - except Sort by most played, which reordered a locked
// playlist in silence. The lock's whole point is that a stray tap cannot wreck a list built over weeks.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Locked', lock: true, items: [
      { id: 'bbbbbbbbb01', title: 'Rarely' },
      { id: 'cccccccccc3', title: 'Sometimes' },
      { id: 'aaaaaaaaaa1', title: 'Often' }
    ] }]));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 0, plays: 9, videos: {
      aaaaaaaaaa1: { plays: 5, last: Date.now() },
      bbbbbbbbb01: { plays: 1, last: Date.now() },
      cccccccccc3: { plays: 3, last: Date.now() }
    } }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });

  const order = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-playlists.v1'))[0].items.map((x) => x.title));
  const msg = () => p.evaluate(() => (document.getElementById('plMsg') || {}).textContent);
  const press = (label) => p.evaluate(async (want) => {
    const li = document.querySelector('#plList .pl-item');
    let chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    if (!chips.some((b) => (b.textContent || '').trim() === want)) {
      const more = chips.filter((b) => /^More/.test((b.textContent || '').trim()))[0];
      more.click();
      await new Promise((r) => setTimeout(r, 300));
      chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    }
    const hit = chips.filter((b) => (b.textContent || '').trim() === want)[0];
    if (!hit) return { found: false, chips: chips.map((b) => (b.textContent || '').trim()) };
    hit.click();
    await new Promise((r) => setTimeout(r, 450));
    return { found: true };
  }, label);

  assert.deepEqual(await order(), ['Rarely', 'Sometimes', 'Often'], 'the locked playlist starts in its own order');

  const sorted = await press('Sort by most played');
  assert.equal(sorted.found, true, 'the Sort by most played chip is on the card: ' + JSON.stringify(sorted.chips));
  assert.deepEqual(await order(), ['Rarely', 'Sometimes', 'Often'],
    'a locked playlist keeps its order: ' + JSON.stringify(await order()));
  assert.equal(await msg(), 'This playlist is locked. Unlock it with the Lock chip on the playlist.',
    'and the card says why the sort did nothing: ' + JSON.stringify(await msg()));
  // unlocked, the same chip really sorts it: the store changes and the box shows the new order, so the guard refuses
  // the lock and not the sort
  /* Stale pin (downloader): this pressed a chip whose exact text was "🔒 Locked". The app carries no such label any more
     ("🔒 Locked" appears nowhere in the bundles), so the press found nothing, the playlist stayed locked, the sort was
     refused, and the guard called the SORT broken. The lock chip is found by what it is now, and the press is asserted, so
     a future rename fails here instead of hiding behind a silent miss. */
  const unlocked = await p.evaluate(async () => {
    const li = document.querySelector('#plList .pl-item');
    let chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button'));
    let hit = chips.filter((b) => /^lock/i.test((b.textContent || '').trim()))[0]
      || chips.filter((b) => /lock/i.test((b.textContent || '') + ' ' + (b.getAttribute('aria-label') || '')))[0];
    if (!hit) {
      const more = chips.filter((b) => /^More/.test((b.textContent || '').trim()))[0];
      if (more) { more.click(); await new Promise((r) => setTimeout(r, 300)); chips = Array.prototype.slice.call(li.querySelectorAll('.pl-acts button')); hit = chips.filter((b) => /lock/i.test((b.textContent || '') + ' ' + (b.getAttribute('aria-label') || '')))[0]; }
    }
    if (hit) hit.click();
    return hit ? (hit.textContent || '').trim() : null;
  });
  assert.ok(unlocked, 'the lock chip is on the card, whatever it is called now');
  await p.waitForTimeout(900);
  await press('Sort by most played');
  assert.deepEqual(await order(), ['Often', 'Sometimes', 'Rarely'],
    'an unlocked playlist sorts by play count in the store: ' + JSON.stringify(await order()));
  await p.evaluate(async () => {
    const b = Array.prototype.slice.call(document.querySelectorAll('#plList .pl-item button')).filter((x) => /Videos \(/.test((x.textContent || '').trim()))[0];
    b.click();
    await new Promise((r) => setTimeout(r, 400));
  });
  assert.deepEqual(await p.evaluate(() => Array.prototype.slice.call(document.querySelectorAll('.plv-box .plv-row'))
    .map((r) => (r.querySelector('.plv-title') || {}).textContent)), ['Often', 'Sometimes', 'Rarely'],
    'and the box shows the sorted order');
  console.log('PASS a locked playlist cannot be resorted');
}).catch((e) => { console.error(e); process.exitCode = 1; });
