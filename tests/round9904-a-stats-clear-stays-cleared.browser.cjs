// Round 9904 (w18): the stats store's listener still returned on a removal, so the Manage app storage card's Clear on
// it was undone by the other tab's next save - measured on the tip: the store held 3 seconds, tab A cleared it from the
// card, tab B saved again and the store came back at 6, carrying the numbers that had just been cleared.
//
// The fix is the removal branch the library (9900) and the playlists (9903) already have, and it sits right next to the
// additive merge from 9902 - so this guard proves both halves on the same page, because a removal branch that fixes the
// clear by breaking the merge would be a worse defect than the one it cures:
//   half 1  a clear in one tab is not written back by the other tab's next save;
//   half 2  two tabs each holding unsaved time still both land their seconds (the 9902 sequence, 6 -> 36 -> 66).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, boot, origin }) => {
  await boot();
  const store = (pg) => pg.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('vp-stats.v1') || 'null'); return s ? { total: Math.round(s.total), vids: Object.keys(s.videos || {}).sort() } : null; } catch (e) { return 'ERR'; } });
  const accrue = (pg, id, n) => pg.evaluate(([i, k]) => { for (let j = 0; j < k; j++) window.__vpStatsAdd8825(3, i); }, [id, n]);
  const open = async (cb) => {
    const pg = await c.newPage();
    pg.on('pageerror', () => {});
    await pg.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await pg.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await pg.waitForTimeout(800);
    return pg;
  };

  // ---- half 1: the clear wins
  const B = await open('9904a');
  await accrue(B, 'bbbbbbbbbbb', 1);
  await B.waitForTimeout(400);
  assert.deepEqual(await store(p), { total: 3, vids: ['bbbbbbbbbbb'] }, 'tab B has saved three seconds: ' + JSON.stringify(await store(p)));
  await p.evaluate(() => { const d = document.getElementById('storageCard298'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); } });
  await p.waitForTimeout(400);
  const chip = p.locator('#storageRows298 .row', { hasText: 'vp-stats.v1' }).locator('button').first();
  await chip.click(); await p.waitForTimeout(200); await chip.click();
  await p.waitForTimeout(1800);
  assert.equal(await store(p), null, 'the card cleared the stats store');
  await B.waitForTimeout(10500);
  await accrue(B, 'bbbbbbbbbbb', 1);
  await B.waitForTimeout(700);
  const afterClear = await store(B);
  assert.equal(afterClear && afterClear.total, 3, 'only the three seconds watched after the clear are stored, not the cleared three beside them (store ' + JSON.stringify(afterClear) + ')');
  await B.close();

  // ---- half 2: the merge from 9902 still holds, on a fresh page and a fresh store
  await p.evaluate(() => localStorage.removeItem('vp-stats.v1'));
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700);
  const C = await open('9904b');
  await accrue(p, 'aaaaaaaaaaa', 10);
  await accrue(C, 'ccccccccccc', 10);
  await p.waitForTimeout(300);
  const settled = await store(p);
  assert.deepEqual(settled && settled.vids, ['aaaaaaaaaaa', 'ccccccccccc'], 'both tabs have saved once, so both videos are in the store: ' + JSON.stringify(settled));
  await p.waitForTimeout(10500);
  await p.evaluate(() => window.__vpStatsAdd8825(3, 'aaaaaaaaaaa'));
  await p.waitForTimeout(500);
  await C.evaluate(() => window.__vpStatsAdd8825(3, 'ccccccccccc'));
  await p.waitForTimeout(1000);
  const merged = await store(p);
  assert.equal(merged.total, 66, 'the store still holds the time both tabs watched, 33 seconds each (store ' + JSON.stringify(merged) + ')');
  console.log('PASS the stats clear stays cleared and the two-tab merge still holds (' + JSON.stringify(afterClear) + ' / ' + JSON.stringify(merged) + ')');
}).catch(e => { console.error(e); process.exitCode = 1; });
