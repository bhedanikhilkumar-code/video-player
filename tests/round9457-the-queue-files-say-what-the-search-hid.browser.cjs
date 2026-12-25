// The queue's text export has followed the library search since round 5649, and the ".m3u" button beside it
// saved the whole queue - so the same card offered two files with different contents. Neither toast named the
// narrowing. Both follow the search now and both say the count when the file is narrower than the queue.
// Round 9457.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const now = Date.now();
    const mk = (id, title, ts) => ({ id, title, dur: 600, ts });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [], hist: [], later: [],
      queue: [mk('qqqqqqqqqq1', 'Jazz night', now - 10), mk('qqqqqqqqqq2', 'Cooking pasta', now - 20), mk('qqqqqqqqqq3', 'Jazz trio', now - 30)]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForFunction(() => document.querySelectorAll('#queueList li[data-vid]').length === 3, null, { timeout: 30000 });
  await p.evaluate(() => {
    window.__cap9457 = null;
    const orig = URL.createObjectURL.bind(URL);
    URL.createObjectURL = function (blob) {
      try { blob.text().then(function (t) { window.__cap9457 = t; }); } catch (e) {}
      return orig(blob);
    };
  });
  const waitToast = (re) => p.waitForFunction((src) => {
    const t = (document.getElementById('vpToast') || {}).textContent || '';
    return new RegExp(src).test(t);
  }, re.source, { timeout: 20000 });

  // Nothing narrowing: the plain sentence, no count.
  await p.evaluate(() => document.getElementById('queueTxtBtn').click());
  await waitToast(/Queue saved as a text file/);
  let said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.equal(/ of 3 videos/.test(said), false, 'no count when nothing is hidden (' + said.trim() + ')');

  await p.fill('#libSearch', 'jazz');
  await p.waitForFunction(() => {
    const rows = [...document.querySelectorAll('#queueList li[data-vid]')];
    return rows.length === 3 && rows.filter((li) => li.style.display !== 'none').length === 2;
  }, null, { timeout: 30000 });

  await p.evaluate(() => document.getElementById('queueTxtBtn').click());
  await waitToast(/2 of 3 videos/);
  said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(said, /Queue saved as a text file/, 'the text file is saved (' + said.trim() + ')');
  assert.match(said, /2 of 3 videos - your search and filters narrow the file\./, 'and it names the count (' + said.trim() + ')');

  // The .m3u beside it holds the same two rows now, and says the same thing.
  await p.evaluate(() => document.getElementById('queueM3uBtn300').click());
  await waitToast(/Queue saved as an \.m3u file[\s\S]*2 of 3 videos/);
  said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(said, /2 of 3 videos - your search and filters narrow the file\./, 'the m3u names the same count (' + said.trim() + ')');

  await p.waitForFunction(() => window.__cap9457 !== null, null, { timeout: 20000 });
  let file = await p.evaluate(() => window.__cap9457);
  assert.match(file, /^#EXTM3U/, 'the file is an m3u (' + String(file).slice(0, 30) + ')');
  let urls = String(file).split('\n').filter((l) => /^https?:/.test(l));
  assert.equal(urls.length, 2, 'and it holds the two rows on screen (' + urls.length + ')');
  assert.equal(/Cooking pasta/.test(file), false, 'not the row the search hides (' + String(file).replace(/\n/g, ' | ') + ')');

  // The queue's own filter box narrows the card too, and it said "{v} of {t} shown" while the file kept
  // every row. Both files follow it now.
  await p.fill('#libSearch', '');
  await p.waitForFunction(() => {
    const rows = [...document.querySelectorAll('#queueList li[data-vid]')];
    return rows.length === 3 && rows.filter((li) => li.style.display !== 'none').length === 3;
  }, null, { timeout: 30000 });
  await p.fill('#qFilter297', 'cooking');
  await p.waitForFunction(() => {
    const rows = [...document.querySelectorAll('#queueList li[data-vid]')];
    return rows.length === 3 && rows.filter((li) => li.style.display !== 'none').length === 1;
  }, null, { timeout: 30000 });
  await p.evaluate(() => { window.__cap9457 = null; });
  await p.evaluate(() => document.getElementById('queueTxtBtn').click());
  await waitToast(/1 of 3 videos/);
  said = await p.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
  assert.match(said, /1 of 3 videos - your search and filters narrow the file\./, 'the filter box is named too (' + said.trim() + ')');
  await p.waitForFunction(() => window.__cap9457 !== null, null, { timeout: 20000 });
  file = await p.evaluate(() => window.__cap9457);
  urls = String(file).split('\n').filter((l) => /^https?:/.test(l));
  assert.equal(urls.length, 1, 'and the text file holds only the row the card shows (' + urls.length + ')');
  assert.match(file, /Cooking pasta/, 'which is the matching one (' + String(file).replace(/\n/g, ' | ') + ')');
});
