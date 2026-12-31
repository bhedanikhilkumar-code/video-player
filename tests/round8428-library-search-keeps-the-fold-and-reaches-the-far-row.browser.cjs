// Two promises the library search has to keep, and the two a faster render must not break.
// 1. A favourites fold the person opened stays open across typing and clearing the box - a search must not
//    quietly put them back to 30 rows, which reads as the list losing their favourites.
// 2. A match on a row far down the store is found and shown. With 200 favourites and a 30-row fold, a
//    search that filtered only what was already rendered would silently stop working for exactly the
//    people the fold exists for.
// The count line must keep reporting the true totals, not the rendered window. Round 8428.
const assert = require('node:assert/strict');
const mk = (k, prefix, title) => Array.from({ length: k }, (_, i) => ({
  id: (prefix + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11),
  title: title ? title(i) : prefix + ' video ' + i + ' with a fairly long title',
  ts: Date.now() - i * 60000
}));
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const favs = mk(200, 'f', (i) => (i === 189 ? 'needle in the far end of the list' : 'f video ' + i + ' with a fairly long title'));
  const lib = { queue: mk(50, 'q'), hist: mk(200, 'h'), favs: favs, later: mk(50, 'l') };
  await p.evaluate((d) => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(d));
  }, lib);
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(600);

  const favRows = () => p.evaluate(() => document.querySelectorAll('#favList li').length);
  const msg = () => p.evaluate(() => (document.getElementById('libSearchMsg') || {}).textContent || '');
  const foldText = () => p.evaluate(() => {
    const b = [...document.querySelectorAll('#favList button')].find((x) => /Show all|Show less/.test(x.textContent || ''));
    return b ? b.textContent.trim() : null;
  });
  const type = (v) => p.evaluate((q) => {
    const s = document.getElementById('libSearch');
    s.value = q; s.dispatchEvent(new Event('input', { bubbles: true }));
  }, v);
  const wait = () => p.waitForTimeout(350);

  // The fold starts closed at 200 rows: 30 rows plus the fold row.
  assert.equal(await favRows(), 31, 'the favourites list starts folded');
  assert.match(await foldText(), /Show all \(170 more\)/, 'and says how many are behind the fold');

  // Open it, then type and clear: it must still be open afterwards.
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('#favList button')].find((x) => /Show all/.test(x.textContent || ''));
    b.click();
  });
  await p.waitForTimeout(400);
  assert.equal(await favRows(), 201, 'Show all opens the whole list');
  await type('video');
  await wait();
  await type('');
  await wait();
  assert.equal(await favRows(), 201, 'the fold the person opened survives a search and a clear (' + await favRows() + ' rows)');
  assert.match(await foldText(), /Show less/, 'and still offers to fold back');

  // A match at row 190 is found and shown, and the count line reports the true totals.
  await type('needle in the far end');
  await wait();
  const far = await p.evaluate(() => [...document.querySelectorAll('#favList li')]
    .filter((li) => li.offsetParent !== null)
    .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()));
  assert.ok(far.some((t) => /needle in the far end/.test(t)), 'the match on the 190th favourite is on screen: ' + JSON.stringify(far.slice(0, 3)));
  assert.match(await msg(), /Favourites 1/, 'and the count line counts it (' + await msg() + ')');
  const shownOf = /Showing (\d+) of (\d+) (?:matching rows|videos)/.exec(await msg());
  assert.ok(shownOf, 'the count line reports shown of total: ' + await msg());
  assert.equal(shownOf[2], '500', 'the total is every row the word was tested against, not the rendered window (' + await msg() + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the opened fold survives a search, a match on the 190th favourite is found, and the count line keeps the true total');
}).catch((e) => { console.error(e); process.exitCode = 1; });
