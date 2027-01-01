// Round 14672 (w5): the unwatched badge counted the page, not the list.
// The favourites fold shows 30 rows of a longer list, and the badge beside the heading counted only those rows:
// measured with 51 unwatched favourites, the folded card read "30 unwatched" and the same card read "51
// unwatched" once Show all was pressed. A person reading the folded card concludes 21 are watched. The fold is a
// page of the list, not a filter on it, so the badge counts the list it is over.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick, files, errors }) => {
  const seed = async (n, watched) => {
    const favs = Array.from({ length: n }, (_, i) => ({ id: ('F' + i + 'xxxxxxxxxxx').slice(0, 11), title: 'Seed ' + (i + 1), done: i < watched }));
    await p.evaluate((f) => localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: f, later: [], hist: [], pls: [] })), favs);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
  };
  const badge = () => p.evaluate(() => { const b = document.getElementById('unwFav280'); return b ? (b.textContent || '').trim() : null; });
  await seed(51, 0);
  const folded = await badge();
  assert.ok(/^51\b/.test(folded || ''), 'the badge counts the whole list while folded (' + JSON.stringify(folded) + ')');
  await p.evaluate(() => { const li = Array.from(document.querySelectorAll('#favList > li')).find((x) => /Show all/i.test(x.textContent || '')); if (li) (li.querySelector('button') || li).click(); });
  await p.waitForTimeout(900);
  const open = await badge();
  assert.ok(/^51\b/.test(open || ''), 'and the same once every row is shown (' + JSON.stringify(open) + ')');
  await seed(51, 5);
  const some = await badge();
  assert.ok(/^46\b/.test(some || ''), 'with five watched, the badge says 46 - it counts the list, it does not say 51 always (' + JSON.stringify(some) + ')');
  assert.deepEqual(errors, []);
  console.log('PASS the unwatched badge counts the list the fold is over, folded or open, and follows what was watched');
});
