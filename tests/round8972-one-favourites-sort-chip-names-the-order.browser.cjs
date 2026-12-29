// Four chips in the favourites tools row reorder the saved list - A to Z, by length, by rating, by
// plays - and each remembered the direction it applied, but nothing cleared the others. After "Sort by
// length" the A to Z chip still read "Sort: A to Z" over a list in length order, so the row claimed two
// orders at once and only one was true; nothing on screen said which chip the list was obeying. One list
// holds one order: the chip that ran last is the only one that names a direction, and the order on
// screen is the one it names. Round 8972.
const assert = require('node:assert/strict');

const titles = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];
const durs = [900, 120, 600, 1500, 300, 60];
const favs = titles.map((t, i) => ({
  id: ('f' + String(i).padStart(4, '0') + 'abcdefghij').slice(0, 11), title: t, dur: durs[i], ts: Date.now() - i * 60000
}));
const rate = { [favs[2].id]: 5, [favs[0].id]: 3, [favs[4].id]: 1 };
const stats = { total: 0, plays: 0, videos: { [favs[1].id]: { plays: 7 }, [favs[3].id]: { plays: 2 } } };

require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(({ lib, rate, stats }) => {
    localStorage.clear();
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 200 }));
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    localStorage.setItem('vp-rate.v1', JSON.stringify(rate));
    localStorage.setItem('vp-stats.v1', JSON.stringify(stats));
  }, { lib: { queue: [], hist: [], favs: favs, later: [] }, rate: rate, stats: stats });
  await p.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const state = () => p.evaluate(() => {
    const label = (id) => { const b = document.getElementById(id); return b ? b.textContent.replace(/\s+/g, ' ').trim() : null; };
    const chips = { az: label('favSortAzBtn'), len: label('favSortLenBtn'), rate: label('favSortRateBtn323'), plays: label('favSortPlaysBtn') };
    const claiming = Object.keys(chips).filter((k) => /^Sort: /.test(chips[k] || ''));
    const rows = [...document.querySelectorAll('#favList li.lib-item')]
      .filter((li) => li.getBoundingClientRect().height > 0)
      .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim().split('Remove')[0].replace(/[★▶\d\s]+$/, '').trim());
    return { chips: chips, claiming: claiming, rows: rows };
  });
  const click = async (sel) => {
    await p.evaluate((s) => { const b = document.querySelector(s); if (b) b.click(); }, sel);
    await p.waitForTimeout(800);
  };
  const only = (s, id, prefix) => {
    assert.deepEqual(s.claiming, [id], 'only ' + id + ' names an order (' + JSON.stringify(s.chips) + ')');
    assert.match(s.chips[id], new RegExp('^Sort: ' + prefix), 'and it names the order it applied (' + s.chips[id] + ')');
  };

  // Nothing sorted yet: no chip claims an order.
  let s = await state();
  assert.deepEqual(s.claiming, [], 'no chip names an order to begin with (' + JSON.stringify(s.chips) + ')');
  assert.deepEqual(s.rows, titles, 'the list is in its saved order');

  await click('#favSortAzBtn');
  s = await state();
  only(s, 'az', 'A to Z');
  assert.deepEqual(s.rows, titles, 'and the list is A to Z');

  // The chip that was claiming A to Z has to stand down when the length sort takes the list.
  await click('#favSortLenBtn');
  s = await state();
  only(s, 'len', 'shortest first');
  assert.deepEqual(s.rows, ['foxtrot', 'bravo', 'echo', 'charlie', 'alpha', 'delta'],
    'and the list is shortest first, which is what the one chip naming an order says (' + s.rows.join(',') + ')');

  await click('#favSortRateBtn323');
  s = await state();
  only(s, 'rate', 'best rated first');
  assert.deepEqual(s.rows, ['charlie', 'alpha', 'echo', 'foxtrot', 'bravo', 'delta'],
    'and the list is best rated first (' + s.rows.join(',') + ')');

  await click('#favSortPlaysBtn');
  s = await state();
  only(s, 'plays', 'most played first');
  assert.deepEqual(s.rows, ['bravo', 'delta', 'charlie', 'alpha', 'echo', 'foxtrot'],
    'and the list is most played first (' + s.rows.join(',') + ')');

  // Back to A to Z, and its second press still flips to Z to A on its own.
  await click('#favSortAzBtn');
  s = await state();
  only(s, 'az', 'A to Z');
  assert.deepEqual(s.rows, titles, 'the list is A to Z again (' + s.rows.join(',') + ')');
  await click('#favSortAzBtn');
  s = await state();
  only(s, 'az', 'Z to A');
  assert.deepEqual(s.rows, titles.slice().reverse(), 'and flipping the same chip gives Z to A (' + s.rows.join(',') + ')');

  // Undo puts the list back and the claim with it.
  await p.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /Undo/.test(x.textContent || '') && x.getBoundingClientRect().height > 0);
    if (b) b.click();
  });
  await p.waitForTimeout(800);
  s = await state();
  assert.ok(s.claiming.length <= 1, 'after Undo at most one chip still names an order (' + JSON.stringify(s.chips) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS one favourites sort chip names the order at a time, and the order on screen is the one it names');
}).catch((e) => { console.error(e); process.exitCode = 1; });
