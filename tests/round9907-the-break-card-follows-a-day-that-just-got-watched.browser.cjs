// Round 9907 (w18): the Break tracker card read the watch stats once at build and on toggle-while-open, so a day that
// had just been watched left it saying "Last watched 2 days ago" and "Watched on 2 of the last 30 days" - in the tab
// that watched and in any other tab, while the store held today with three seconds in it.
//
// The card's content is on screen while its details element is shut (round 9154), so the toggle-only paint is not a
// hidden case: measured, the line has a box and is visible with the card closed. Nothing in the app announces a stats
// change - there is no stats-changed event and no paint registry for stats cards - so this card has to follow the
// store itself, from both directions: saveStats in this tab and the storage event from another.
//
// This guard drives both: tab A watches three seconds through the app's own stats path, and the card in tab A and in
// tab B both have to move to "Watched today" and "3 of the last 30 days".
//
// Mutation check: remove the saveStats wrap and the storage listener and both assertions stay at "2 days ago".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], hist: [], queue: [] }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({
      total: 120, videos: {}, days: { '2026-12-14': 60, '2026-12-15': 60 }
    }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const open = async (cb) => {
    const pg = await c.newPage();
    pg.on('pageerror', () => {});
    await pg.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await pg.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await pg.waitForTimeout(900);
    return pg;
  };
  const view = (pg) => pg.evaluate(() => {
    const el = document.getElementById('brkMain');
    const card = document.getElementById('breakCard');
    const r = el ? el.getBoundingClientRect() : null;
    return {
      open: !!(card && card.open),
      onScreen: !!(el && el.offsetParent !== null && r && r.height > 0),
      text: el ? el.textContent.replace(/\s+/g, ' ').trim() : null
    };
  });

  const B = await open('9907');
  const before = await view(B);
  assert.equal(before.onScreen, true, 'the break card line is on screen with the card shut (round 9154)');
  assert.match(before.text || '', /Last watched 2 days ago/, 'it starts from the two seeded days: ' + JSON.stringify(before.text));
  assert.match(before.text || '', /Watched on 2 of the last 30 days/, 'and counts those two days: ' + JSON.stringify(before.text));

  // Tab A watches three seconds today, through the app's own stats path.
  await p.evaluate(() => window.__vpStatsAdd8825(3, 'aaaaaaaaaa1'));
  await p.waitForTimeout(1500);

  const afterA = await view(p);
  assert.match(afterA.text || '', /Watched today/, 'the tab that watched says so on its own card: ' + JSON.stringify(afterA.text));
  assert.match(afterA.text || '', /Watched on 3 of the last 30 days/, 'and counts today: ' + JSON.stringify(afterA.text));

  const afterB = await view(B);
  assert.match(afterB.text || '', /Watched today/,
    'the other tab says so too, instead of reading "' + (afterB.text || '') + '" while the store holds today');
  assert.match(afterB.text || '', /Watched on 3 of the last 30 days/, 'and counts the day: ' + JSON.stringify(afterB.text));

  await B.close();
  console.log('PASS the break card follows a day that just got watched, in both tabs');
}).catch((e) => { console.error(e); process.exitCode = 1; });
