// Round 9908 (w18): every stats-reading card painted at build and on toggle-while-open, and nothing in the app
// announces a stats change, so a save in one tab left all of them reading the build-time store in every other tab.
// Round 9907 proved the class on the Break tracker card alone; this is the registry that carries the rest, driven from
// both directions - the wrapped saveStats for this tab and the storage event for another, including e.key === null for
// "Reset all".
//
// The guard measures the second tab, which is where the defect lived: tab B saves a richer store, and every card in
// tab A has to follow it - the data estimate, the busiest weekday, the best week, the variety check and the break
// tracker. The same-tab half is measured on tab B itself, through the app's own stats path.
//
// Mutation check: drop the registry pushes and the two drives, and tab A keeps "2 min watched", "Monday" and
// "Watch at least 2 different videos to see this." while the store holds six minutes, four on a Thursday, and two
// videos.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  const IDS = ['dataEstMain', 'wdMain', 'wkMain', 'varMain', 'wkeMain', 'spTotal', 'brkMain'];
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

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9908', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const snap = (pg) => pg.evaluate((ids) => {
    const o = {};
    ids.forEach((id) => { const el = document.getElementById(id); o[id] = el ? el.textContent.replace(/\s+/g, ' ').trim() : null; });
    return o;
  }, IDS);

  const before = await snap(p);
  assert.match(before.dataEstMain || '', /2 min watched/, 'tab A starts from the two seeded minutes: ' + JSON.stringify(before.dataEstMain));
  assert.match(before.wdMain || '', /Monday/, 'and from a Monday: ' + JSON.stringify(before.wdMain));
  assert.match(before.brkMain || '', /Watched on 2 of the last 30 days/, 'and two watched days: ' + JSON.stringify(before.brkMain));

  // Tab B saves a richer store: six minutes in all, four of them today (a Thursday), on two videos.
  await B.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('vp-stats.v1'));
    s.total = 360; s.days['2026-12-17'] = 240;
    s.videos = { aaaaaaaaaa1: { secs: 180, plays: 1 }, bbbbbbbbbbb: { secs: 180, plays: 1 } };
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
  });
  await p.waitForTimeout(1500);

  const afterA = await snap(p);
  assert.match(afterA.dataEstMain || '', /6 min watched/, 'the other tab re-estimates the data: ' + JSON.stringify(afterA.dataEstMain));
  assert.match(afterA.wdMain || '', /Thursday/, 'and moves the busiest weekday: ' + JSON.stringify(afterA.wdMain));
  assert.match(afterA.wkMain || '', /6 min total/, 'and the best week: ' + JSON.stringify(afterA.wkMain));
  assert.ok(!/at least 2 different videos/.test(afterA.varMain || ''), 'and the variety check has its two videos: ' + JSON.stringify(afterA.varMain));
  assert.match(afterA.brkMain || '', /Watched today/, 'and the break tracker says today was watched: ' + JSON.stringify(afterA.brkMain));

  const registry = await p.evaluate(() => (window.__statsPaint9908 || []).length);
  assert.ok(registry >= 7, 'the cards filled one registry, ' + registry + ' of at least 7');

  // The same-tab half: tab B watches through the app's own stats path and its own cards follow, without a reload.
  await B.evaluate(() => window.__vpStatsAdd8825(3, 'ccccccccccc'));
  await B.waitForTimeout(1200);
  const afterB = await snap(B);
  assert.match(afterB.brkMain || '', /Watched today/, 'the tab that watched follows its own save: ' + JSON.stringify(afterB.brkMain));
  assert.match(afterB.dataEstMain || '', /6 min watched/,
    'and its own cards repaint on its own save, so the six minutes are not a reading it never took: ' + JSON.stringify(afterB.dataEstMain));

  await B.close();
  console.log('PASS the stats cards follow a save from the other tab and from their own');
}).catch((e) => { console.error(e); process.exitCode = 1; });
