// The library search summary counts matches per list, but it listed those counts in the order
// the code happens to walk the lists, not the order the page shows them. With a match in every
// list it read "Queue 1 · Watch later 1 · Favourites 1 · History 1 · Playlists 1 · Archived 1"
// while the page shows Playlists above Queue and the Archived shelf above Favourites, so the
// counts could not be read against the page top to bottom. The line now follows the page.
// Round 5555.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, t, secs) => ({ id, title: t, ts: now - secs * 1000, dur: secs });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [mk('aaaaaaaaaa1', 'Zebra queued', 10)],
      favs: [mk('bbbbbbbbb01', 'Zebra fav', 30)],
      later: [mk('cccccccccc1', 'Zebra later', 40)],
      hist: [mk('ddddddddd01', 'Zebra watched', 50)]
    }));
    localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Zebra list', items: [mk('eeeeeeeeee1', 'Inside zebra', 20)] }]));
    localStorage.setItem('vp-archive388.v1', JSON.stringify([mk('ffffffffff1', 'Zebra parked', 60)]));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(300);

  await p.fill('#libSearch', 'zebra');
  await p.waitForTimeout(500);
  const out = await p.evaluate(() => {
    const msg = document.getElementById('libSearchMsg').textContent.trim();
    // each count reads "<list> <n>"; the list name can be more than one word
    const parts = msg.split('\u00b7').slice(1).map(s => s.trim().replace(/\s+\d+$/, ''));
    // where the page actually puts each of those lists, top to bottom
    const heads = { Queue: 'lhQueue', Playlists: 'lhPlaylists', 'Watch later': 'lhLater', Favourites: 'lhFavs', History: 'lhHist', Archived: 'lhArch388' };
    const page = Object.keys(heads).map(name => {
      const el = document.getElementById(heads[name]);
      return el ? { name, top: el.getBoundingClientRect().top, shown: el.getBoundingClientRect().height > 0 } : null;
    }).filter(Boolean).filter(x => x.shown).sort((a, b) => a.top - b.top).map(x => x.name);
    return { msg, parts, page };
  });
  // Round 9447: 9204 dropped the words "matching rows" from this summary; it reads "Showing N of M" now.
  assert.match(out.msg, /^Showing \d+ of \d+/, 'the summary is there (' + out.msg + ')');
  assert.equal(out.parts.length, 6, 'all six lists with a match are counted (' + out.msg + ')');
  assert.equal(out.page.length, 6, 'and all six of those lists are on the page (' + out.page.join(', ') + ')');
  assert.deepEqual(out.parts, out.page, 'the counts follow the page top to bottom (' + out.msg + ')');

  // the counts themselves are unchanged
  assert.match(out.msg, /Queue 1/);
  assert.match(out.msg, /Playlists 1/);
  assert.match(out.msg, /Watch later 1/);
  assert.match(out.msg, /Favourites 1/);
  assert.match(out.msg, /History 1/);
  assert.match(out.msg, /Archived 1/);

  // and a single-list search is untouched
  await p.fill('#libSearch', 'parked');
  await p.waitForTimeout(400);
  assert.match(await p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim()), /^Showing 1 of \d+.*\u00b7 Archived 1$/, 'a one-list search reads as before');

  assert.deepEqual(errors, []);
  console.log('PASS the search summary lists the counts in page order');
});
