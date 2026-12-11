// Recently watched groups its rows under Today / Yesterday / date headings. A search hid every
// heading whenever the box had any text (round 213), which was right when the word emptied a
// group and wrong when it did not: searching for one video from today left that row on screen
// with no Today label above it, sitting between yesterday's rows and the next heading, so the
// row looked like it belonged to the day before. A heading now hides only when every row in its
// own group is hidden, and a word that matches nothing still hides them all. Round 5628.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors, boot }) => {
  await p.evaluate(() => {
    const day = 86400000, now = Date.now();
    const mk = (id, t, ts) => ({ id, title: t, ts, dur: 600 });
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], later: [], favs: [],
      hist: [mk('aaaaaaaaaa1', 'Alpha today', now - 3600000), mk('bbbbbbbbb01', 'Bravo today', now - 7200000),
             mk('cccccccccc1', 'Charlie yesterday', now - day - 3600000), mk('dddddddddd1', 'Delta yesterday', now - day - 7200000)]
    }));
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histGroup: true, histGrouped478: true }));
  });
  await boot();
  await p.evaluate(() => {
    const sec = document.getElementById('library');
    if (sec && sec.classList.contains('sec-collapsed')) { const t = sec.querySelector('.sec-toggle'); if (t) t.click(); }
  });
  await p.waitForTimeout(500);

  // The heading each visible row sits under, read the way a person reads the list.
  const groups = () => p.evaluate(() => {
    const ul = document.getElementById('histList');
    const label = (li) => { const t = li.textContent.trim(); const m = t.match(/^(Today|Yesterday)/); return m ? m[1] : t.slice(0, 12); };
    const out = []; let head = null;
    for (const li of ul.children) {
      const shown = li.style.display !== 'none';
      if (li.classList.contains('hist-day')) { head = shown ? label(li) : null; continue; }
      if (!shown) continue;
      out.push((head === null ? '(no heading) ' : head + ' > ') + li.textContent.trim().split('Length')[0].trim());
    }
    return out;
  });
  const heads = () => p.evaluate(() => [...document.querySelectorAll('#histList .hist-day')]
    .map(li => { const t = li.textContent.trim(); const m = t.match(/^(Today|Yesterday)/); return { text: m ? m[1] : t.slice(0, 12), shown: li.style.display !== 'none' }; }));
  const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.trim());

  assert.deepEqual((await heads()).map(h => h.shown), [true, true], 'both day headings start visible (' + JSON.stringify(await heads()) + ')');
  assert.deepEqual(await groups(), ['Today > Alpha today', 'Today > Bravo today', 'Yesterday > Charlie yesterday', 'Yesterday > Delta yesterday'],
    'each row sits under its own day (' + JSON.stringify(await groups()) + ')');

  await p.fill('#libSearch', 'alpha');
  await p.waitForTimeout(500);
  assert.match(await msg(), /History 1/, 'the search finds the one row (' + await msg() + ')');
  assert.deepEqual(await groups(), ['Today > Alpha today'],
    'the match keeps the Today heading it belongs to (' + JSON.stringify(await groups()) + ')');
  const h1 = await heads();
  assert.equal(h1[0].shown, true, 'Today stays on screen because its group still has a row');
  assert.equal(h1[1].shown, false, 'Yesterday goes away because nothing in it matches');

  await p.fill('#libSearch', 'charlie');
  await p.waitForTimeout(500);
  assert.deepEqual(await groups(), ['Yesterday > Charlie yesterday'],
    'a match from yesterday keeps the Yesterday heading (' + JSON.stringify(await groups()) + ')');
  const h2 = await heads();
  assert.equal(h2[0].shown, false, 'Today hides when nothing in it matches');
  assert.equal(h2[1].shown, true, 'Yesterday stays for its match');

  await p.fill('#libSearch', 'zzz');
  await p.waitForTimeout(500);
  assert.match(await msg(), /Nothing matches/, 'a word nothing matches still says so (' + await msg() + ')');
  assert.deepEqual((await heads()).map(h => h.shown), [false, false], 'and hides every heading rather than labelling empty groups (' + JSON.stringify(await heads()) + ')');

  await p.fill('#libSearch', '');
  await p.waitForTimeout(500);
  assert.deepEqual((await heads()).map(h => h.shown), [true, true], 'clearing the box brings both headings back (' + JSON.stringify(await heads()) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS a day heading stays with the rows a search leaves in its group');
});
