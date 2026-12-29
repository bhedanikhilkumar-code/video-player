// Round 9906 (w18): the Rate backlog counter did not follow another tab's rating, and it is on screen while the card
// is closed - so one tab showed a row with "★ 3" on it beside the sentence "0/1 of your favourites are rated".
//
// The card repaints on vp-rate-changed only `if (card.open)`, which is the round 9154 trap: this app's details content
// is visible while closed (measured here: the counter has a 260x21 box with the card shut), so a guard on `open`
// leaves exactly the case a person can see stale. In the tab that rated, paint() runs directly and the number is
// right; in the other tab the event fires and is thrown away.
//
// This guard drives it with two real tabs: tab B has the card shut, tab A rates three stars from its own backlog card,
// and B's counter has to read 1/1 with the row gone from its list.
//
// Mutation check: put the `if (card.open)` guard back and the counter stays "0/1 of your favourites are rated" while
// the same tab's row shows "★ 3".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({
      favs: [{ id: 'aaaaaaaaaa1', title: 'Unrated fav', t: 100, done: false }],
      later: [], hist: [], queue: []
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(700);

  const open = async (cb) => {
    const pg = await c.newPage();
    pg.on('pageerror', () => {});
    await pg.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await pg.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await pg.waitForTimeout(800);
    return pg;
  };
  const view = (pg) => pg.evaluate(() => {
    const el = document.getElementById('rbCount');
    const card = document.getElementById('rateBacklogCard');
    const r = el ? el.getBoundingClientRect() : null;
    return {
      open: !!(card && card.open),
      count: el ? el.textContent : null,
      onScreen: !!(el && el.offsetParent !== null && r && r.height > 0),
      rows: [...document.querySelectorAll('#rbList li')].map((li) => li.textContent.trim().slice(0, 40)),
      badge: (document.querySelector('.rate-badge') || {}).textContent || null,
      store: localStorage.getItem('vp-rate.v1')
    };
  });

  const B = await open('9906');
  const before = await view(B);
  assert.equal(before.open, false, 'the card starts shut in the second tab');
  assert.equal(before.onScreen, true, 'and its counter is on screen anyway, which is why this case matters (round 9154)');
  assert.match(before.count || '', /^0\/1 /, 'the second tab starts with nothing rated: ' + JSON.stringify(before.count));

  // Tab A rates three stars from its own backlog card, the surface that rates an unrated row.
  await p.evaluate(() => {
    const card = document.getElementById('rateBacklogCard');
    if (!card.open) card.open = true;
    card.querySelectorAll('#rbList button')[2].click();
  });
  await p.waitForTimeout(1000);

  const afterA = await view(p);
  assert.deepEqual(JSON.parse(afterA.store || '{}'), { aaaaaaaaaa1: 3 }, 'tab A stored the rating: ' + JSON.stringify(afterA.store));
  assert.match(afterA.count || '', /^1\/1 /, 'and its own counter says so: ' + JSON.stringify(afterA.count));

  const afterB = await view(B);
  assert.equal(afterB.badge, '★ 3', 'the second tab row already follows the rating: ' + JSON.stringify(afterB.badge));
  assert.match(afterB.count || '', /^1\/1 /,
    'the counter beside that row follows it too, instead of reading "' + (afterB.count || '') + '" while the row says "' + (afterB.badge || '') + '"');
  assert.ok(!afterB.rows.some((r) => /Unrated fav/.test(r)), 'and the row is gone from the backlog list: ' + JSON.stringify(afterB.rows));

  await B.close();
  assert.deepEqual(await p.evaluate(() => []), []);
  console.log('PASS another tab\'s rating moves the backlog counter while the card is shut (' + JSON.stringify(afterB.count) + ')');
}).catch((e) => { console.error(e); process.exitCode = 1; });
