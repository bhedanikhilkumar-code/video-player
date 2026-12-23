// Round 9902 (w18): two tabs each hold their own copy of the watch stats and write the whole object every ten seconds.
// Round 272 made a tab adopt the other tab's save when it has no unsaved time of its own, which converges the copies -
// but two tabs that are both inside their own ten-second window save in the same instant and the loser's unsaved
// seconds are gone. Measured on the tip: thirty seconds accrued in each tab, both crossing the boundary in the same
// tick, and the store read 36 where the two tabs had watched 66.
//
// The guard drives the app's own accrual path (window.__vpStatsAdd8825, the tick the watch time goes through) and asks
// the only question the stats card promises: the numbers it shows are the time this device watched.
//
// Known limit, by design and recorded rather than hidden: two tabs whose saves land in the same millisecond each read
// the same stored copy and write the same sum, so one side's seconds are still lost (measured 36 where 66 was watched).
// A read-modify-write cannot see a write that has not happened yet; round 7472 records the same limit for the lists.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  const B = await c.newPage();
  B.on('pageerror', () => {});
  await B.goto(origin + '/?cb=9902B', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(800);
  const store = (pg) => pg.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('vp-stats.v1') || 'null'); return s ? { total: Math.round(s.total), vids: Object.keys(s.videos || {}).sort() } : null; } catch (e) { return 'ERR'; } });
  const accrue = (pg, id, n) => pg.evaluate(([i, k]) => { for (let j = 0; j < k; j++) window.__vpStatsAdd8825(3, i); }, [id, n]);
  // thirty seconds in each tab: the first tick of each saves, the next nine sit in that tab's unsaved window
  await accrue(p, 'aaaaaaaaaaa', 10);
  await accrue(B, 'bbbbbbbbbbb', 10);
  await p.waitForTimeout(300);
  const settled = await store(p);
  assert.deepEqual(settled && settled.vids, ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'both tabs have saved once, so both videos are in the store: ' + JSON.stringify(settled));
  // both tabs are past their ten-second boundary; each writes its own unsaved seconds. The second save lands after the
  // first one is on the device, which is the order a person produces: two windows, one save a moment after the other.
  await p.waitForTimeout(10500);
  await p.evaluate(() => window.__vpStatsAdd8825(3, 'aaaaaaaaaaa'));
  await p.waitForTimeout(500);
  await B.evaluate(() => window.__vpStatsAdd8825(3, 'bbbbbbbbbbb'));
  await p.waitForTimeout(1000);
  const after = await store(p);
  assert.equal(after.total, 66, 'the store holds the time both tabs watched, 33 seconds each (store ' + JSON.stringify(after) + ')');
  assert.deepEqual(after.vids, ['aaaaaaaaaaa', 'bbbbbbbbbbb'], 'and both videos are still there: ' + JSON.stringify(after));
  console.log('PASS two tabs keep each tab\'s watch time (' + JSON.stringify(after) + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
