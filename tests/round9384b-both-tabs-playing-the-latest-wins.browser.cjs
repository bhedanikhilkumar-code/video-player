// Round 9384b: the legitimate half of the two-tab rule. A parked tab must not win, but a tab that is actually
// playing must - so when both tabs play, the one that played most recently owns the place, and the other tab's
// next resume shows that position rather than its own. Measured with the fix: tab 1 plays to ~40, tab 2 resumes
// there and plays to ~90, then tab 1 plays on to ~70 and is the last person watching; the store ends up holding
// tab 1's place, and a reloaded tab 2 lands there, not at its own 90.
const assert = require('node:assert/strict');
// Round 11274 (worker 19): the fixture is built when the box does not have it. Before this, a box whose /tmp had been
// reset failed here with a TimeoutError on readyState - which read as the store never recovering, the opposite of what
// this guard proves. tests/soak-fixture.cjs says why it exists.
const A = require('./soak-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, c, boot }) => {
  const ct = (pg) => pg.evaluate(() => Number(document.getElementById('lpVideo').currentTime.toFixed(1)));
  const store = (pg) => pg.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-lp-pos.v1') || '{}'); } catch (e) { return {}; } });
  const openOn = async (pg) => { await pg.locator('#lpFile').setInputFiles(A); await pg.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 }); await pg.waitForTimeout(500); };
  const playTo = async (pg, from, ms) => { await pg.evaluate(t => { lpVideo.currentTime = t; lpVideo.play().catch(() => {}); }, from); await pg.waitForTimeout(ms); await pg.evaluate(() => { try { lpVideo.pause(); } catch (e) {} }); await pg.waitForTimeout(400); };
  const placeOf = (m) => { const e = m[Object.keys(m)[0]]; return typeof e === 'number' ? e : (e && e.t); };
  await boot();
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.reload(); await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p.waitForTimeout(700);
  await openOn(p);
  await playTo(p, 35, 6000);
  const tab1First = await ct(p);
  assert.ok(tab1First >= 38 && tab1First <= 45, 'tab 1 played to about 40 (' + tab1First + ')');
  const p2 = await c.newPage();
  p2.on('pageerror', () => {});
  await p2.goto(p.url(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p2.waitForTimeout(700);
  await openOn(p2);
  assert.ok(Math.abs(await ct(p2) - tab1First) < 4, 'tab 2 resumed at tab 1\'s place (' + await ct(p2) + ')');
  await playTo(p2, 85, 6000);
  const tab2Place = await ct(p2);
  assert.ok(tab2Place >= 88, 'tab 2 played on to about 90 (' + tab2Place + ')');
  // tab 1 is the last person watching: it plays on, and its place is newer activity than tab 2's
  await playTo(p, 65, 6000);
  const tab1Second = await ct(p);
  assert.ok(tab1Second >= 68, 'tab 1 played on to about 70 (' + tab1Second + ')');
  const afterBoth = await store(p);
  const stored = placeOf(afterBoth);
  assert.ok(Math.abs(stored - Math.floor(tab1Second)) <= 2, 'the store holds the place of the tab that played most recently (' + JSON.stringify(afterBoth) + ' vs tab 1 at ' + tab1Second + ')');
  // the loser's next resume shows the winner's place, not its own
  await p2.reload(); await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }); await p2.waitForTimeout(700);
  await openOn(p2);
  const loserLanded = await ct(p2);
  assert.ok(Math.abs(loserLanded - tab1Second) <= 3, 'tab 2 resumes at the newest place rather than its own (' + loserLanded + ' vs its own ' + tab2Place + ')');
  await p2.close();
  console.log('PASS both tabs playing, the most recent player wins: store ' + stored + ', the loser resumed at ' + loserLanded + ' instead of its own ' + tab2Place);
}).catch(e => { console.error(e); process.exitCode = 1; });
