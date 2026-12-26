// Round 9909 (w18): round272's stats-cross-tab assertion matched an implementation string
// (`e.key !== STATS_KEY || !e.newValue || statsDirty`) instead of the property. Round 9904 replaced that expression when
// it made a removal win over the other tab's next save, so the string is gone and the guard went red while the
// property got stronger. This drives the four cases the string only described:
//   1. a stats write from another tab is adopted and repaints;
//   2. a removal from another tab empties the numbers and the merge base, so this tab's next save does not write the
//      cleared numbers back;
//   3. an unrelated key does nothing at all;
//   4. a tab holding unsaved watch time does not adopt the other tab's copy.
//
// Mutation check: drop `if (statsDirty) return;` and case 4 goes red; ignore `!e.newValue` and case 2 goes red; widen
// the key test and case 3 goes red.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  const line = (pg) => pg.evaluate(() => {
    const el = document.getElementById('dataEstMain');
    return el ? el.textContent.replace(/\s+/g, ' ').trim() : null;
  });
  const total = (pg) => pg.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-stats.v1')).total; } catch (e) { return null; } });

  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], hist: [], queue: [] }));
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 120, videos: {}, days: { '2026-12-14': 60, '2026-12-15': 60 } }));
  });
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(900);

  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9909', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(900);

  const base = await line(p);
  assert.match(base || '', /2 min watched/, 'tab A starts from the two seeded minutes: ' + JSON.stringify(base));

  // Case 3 first, because it must leave nothing behind: an unrelated key does nothing at all.
  await B.evaluate(() => localStorage.setItem('vp-tour.v1', '1'));
  await p.waitForTimeout(700);
  assert.equal(await line(p), base, 'an unrelated key does not repaint or adopt anything');

  // Case 1: a stats write from the other tab is adopted and repaints.
  await B.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('vp-stats.v1'));
    s.total = 360; s.days['2026-12-17'] = 240;
    s.videos = { aaaaaaaaaa1: { secs: 180, plays: 1 }, bbbbbbbbbbb: { secs: 180, plays: 1 } };
    localStorage.setItem('vp-stats.v1', JSON.stringify(s));
  });
  await p.waitForTimeout(1200);
  const adopted = await line(p);
  assert.match(adopted || '', /6 min watched/, 'the other tab\'s write is adopted and repaints: ' + JSON.stringify(adopted));

  // Case 2: a removal empties the numbers here, and this tab's next save does not write them back.
  await B.evaluate(() => localStorage.removeItem('vp-stats.v1'));
  await p.waitForTimeout(900);
  assert.equal(await total(p), null, 'the store is gone after the other tab removed it');
  const emptied = await line(p);
  assert.ok(!/6 min watched/.test(emptied || ''), 'and this tab stopped showing the numbers that were cleared: ' + JSON.stringify(emptied));
  await p.evaluate(() => window.__vpStatsAdd8825(3, 'ccccccccccc'));
  await p.waitForTimeout(11000);  // the stats buffer flushes on its own timer
  const afterClear = await total(p);
  assert.ok(afterClear !== null && afterClear <= 10,
    'only what was watched after the clear is stored, not the cleared six minutes beside it: ' + JSON.stringify(afterClear));

  // Case 4: a tab holding unsaved watch time does not adopt the other tab's copy. The ten-second save is the thing
  // that would clear that flag under the test, so the clock is pinned before these two pages load the bundle: Date.now
  // never advances, so statsAdd never crosses its ten-second window, so statsDirty stays true for as long as this case
  // needs. Nothing about the app is stubbed out - it is the same adoption path, with the save timer unable to fire.
  await c.addInitScript(() => { const T = 1766000000000; Date.now = () => T; });
  const C = await c.newPage();
  C.on('pageerror', () => {});
  await C.goto(origin + '/?cb=9909dirty', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await C.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await C.waitForTimeout(900);
  const D = await c.newPage();
  D.on('pageerror', () => {});
  await D.goto(origin + '/?cb=9909writer', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await D.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await D.waitForTimeout(900);

  const dirtyLine = await line(C);
  await C.evaluate(() => { window.__vpStatsAdd8825(3, 'ddddddddddd'); window.__vpStatsAdd8825(3, 'ddddddddddd'); });
  await D.evaluate(() => {
    localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 3600, videos: { eeeeeeeeeee: { secs: 3600, plays: 1 } }, days: { '2026-12-17': 3600 } }));
  });
  await C.waitForTimeout(1200);
  const kept = await line(C);
  assert.ok(!/1 hr watched/.test(kept || ''),
    'a tab with unsaved watch time keeps its own numbers instead of adopting the other tab\'s hour: ' + JSON.stringify(kept));
  await C.close(); await D.close();

  await B.close();
  console.log('PASS the stats cross-tab listener adopts a write, honours a removal, ignores other keys and keeps unsaved time');
}).catch((e) => { console.error(e); process.exitCode = 1; });
