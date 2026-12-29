// Round 9384: two tabs on the same file overwrote each other's place, and the winner was whichever tab wrote last
// rather than whoever was watching. Measured before the fix: tab 1 parked at 0:35, tab 2 resumed there and saved
// 1:35, tab 2 closed, and reloading tab 1 reopened at 0:35 because tab 1's own stale save wrote back over 1:35.
// The place now carries the time of the playback activity that produced it, and a tab skips its own write when the
// store holds activity newer than its own.
const assert = require('node:assert/strict');
// Round 11274 (worker 19): the fixture is built when the box does not have it. Before this, a box whose /tmp had been
// reset failed here with a TimeoutError on readyState - which read as the store never recovering, the opposite of what
// this guard proves. tests/soak-fixture.cjs says why it exists.
const A = require('./soak-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const ct = (pg) => pg.evaluate(() => Number(document.getElementById('lpVideo').currentTime.toFixed(1)));
  const store = (pg) => pg.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'); } catch (e) { return {}; } });
  const openOn = async (pg) => { await pg.locator('#lpFile').setInputFiles(A); await pg.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 }); await pg.waitForTimeout(900); };
  const playTo = async (pg, from, ms) => { await pg.evaluate(t => { lpVideo.currentTime = t; lpVideo.play().catch(() => {}); }, from); await pg.waitForTimeout(ms); await pg.evaluate(() => lpVideo.pause()); };
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700);
  // tab 1 plays to about 35 and parks there
  await openOn(p);
  await playTo(p, 30, 6000);
  const tab1 = await ct(p);
  assert.ok(tab1 >= 33 && tab1 <= 40, 'tab 1 is parked around 35 (' + tab1 + ')');
  // tab 2 resumes there and plays on to about 95, then closes
  const p2 = await c.newPage();
  p2.on('pageerror', () => {});
  await p2.goto(p.url(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p2.waitForTimeout(700);
  await openOn(p2);
  assert.ok(Math.abs(await ct(p2) - tab1) < 3, 'tab 2 resumed at the place tab 1 left (' + await ct(p2) + ')');
  await playTo(p2, 90, 6000);
  const tab2 = await ct(p2);
  await p2.close();
  const afterClose = await store(p);
  const entry = afterClose[Object.keys(afterClose)[0]];
  const storedPos = typeof entry === 'number' ? entry : (entry && entry.t);
  assert.ok(storedPos >= 90, 'the store holds the place tab 2 produced (' + JSON.stringify(afterClose) + ')');
  // tab 1 reloads: it must land where the person actually watched last, not at its own parked place
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700);
  await openOn(p);
  const landed = await ct(p);
  assert.ok(landed >= tab2 - 3, 'tab 1 reopens at the newer place, not its own stale one (' + landed + ' vs tab2 ' + tab2 + ', tab1 ' + tab1 + ')');
  console.log('PASS a parked tab does not overwrite a newer place: reopened at ' + landed + ' where the newer tab had ' + tab2);
}).catch(e => { console.error(e); process.exitCode = 1; });
