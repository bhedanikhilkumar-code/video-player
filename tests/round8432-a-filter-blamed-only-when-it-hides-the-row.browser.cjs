// With the library search scoped to Favourites and the "Only rated" chip on, a word that matches three
// history rows read "Nothing matches while these filters are on." Turning the filter off showed nothing -
// the scope was the reason all along - so the line sent the person to work that could not help them, the
// same shape as the scope sentence fixed beside it. The filter sentence now asks its question inside the
// scope the search is in: it appears when turning the filters off really would show a row, and not
// otherwise. Round 8432.
const assert = require('node:assert/strict');
const mk = (k, prefix) => Array.from({ length: k }, (_, i) => ({ id: (prefix + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: prefix + ' clip ' + i, dur: 300, ts: Date.now() - i * 60000 }));
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const lib = { queue: [], hist: mk(3, 'watched'), favs: mk(3, 'fave'), later: [] };
  await p.evaluate((d) => {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    localStorage.setItem('vp-library.v1', JSON.stringify(d));
  }, lib);
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const msg = () => p.evaluate(() => (document.getElementById('libSearchMsg') || {}).textContent || '');
  const scopeTo = (s) => p.evaluate((want) => {
    [...document.querySelectorAll('#libScope button')].find((b) => b.dataset.scope === want).click();
  }, s);
  const search = (q) => p.evaluate((v) => {
    const s = document.getElementById('libSearch');
    s.value = v; s.dispatchEvent(new Event('input', { bubbles: true }));
  }, q);
  const rated = () => p.evaluate(() => document.getElementById('favRatedBtn').click());

  // Case 1: the filter is NOT the reason - the match is in another list.
  await scopeTo('favs');
  await p.waitForTimeout(250);
  await rated();
  await p.waitForTimeout(250);
  await search('watched');
  await p.waitForTimeout(450);
  const blameFilter = await msg();
  assert.doesNotMatch(blameFilter, /while these filters are on/, 'a filter that hides nothing is not blamed: ' + JSON.stringify(blameFilter));
  assert.match(blameFilter, /Nothing in this list/, 'the scope is named instead: ' + JSON.stringify(blameFilter));

  // Turning the filter off proves it: the line does not change its reason.
  await rated();
  await p.waitForTimeout(400);
  assert.match(await msg(), /Nothing in this list/, 'and turning the filter off shows the same reason, so the first sentence was right (' + await msg() + ')');

  // Case 2: the filter IS the reason - a favourite match hidden by "Only rated".
  await search('');
  await p.waitForTimeout(300);
  await rated();
  await p.waitForTimeout(300);
  await search('fave');
  await p.waitForTimeout(450);
  const said2 = await msg();
  assert.match(said2, /Nothing matches while these filters are on/, 'a filter that really hides the row is still named: ' + JSON.stringify(said2));
  const lenChip = await p.evaluate(() => !document.getElementById('libSearchLenOffBtn5556').hidden);
  assert.ok(lenChip, 'and the way-out chip is offered with it');

  assert.deepEqual(errors, []);
  console.log('PASS the filter sentence appears only when the filters are what hide the row, and the scope is named when they are not');
}).catch((e) => { console.error(e); process.exitCode = 1; });
