// Round 14155 (w19): two tabs adding in the same moment keep both rows - in the store and in both tabs.
// Measured before this round: the write log showed ["aaa","bbb","ccc"] then ["aaa","bbb","ddd"], so the later write
// dropped the earlier tab's row, and one tab then showed a queue the store did not have.
//
// NOT fixed by this round, and this guard does not claim it: a CLEAR in one tab with the other tab open still puts rows
// back, because a save already in flight in the other tab lands after the clear and unions its own rows in. That is a
// separate round with its own guard. Do not read this file as saying the multi-tab clear is fixed.
const R = __dirname + '/';
const assert = require('node:assert/strict');

require(R + 'round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await boot();
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await boot();
  const origin = new URL(p.url()).origin;
  const B = await p.context().newPage();
  B.setDefaultTimeout(25000);
  await B.goto(origin + '/?tab=b', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await B.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await B.waitForTimeout(1200);

  const add = (page, id) => page.evaluate((vid) => {
    const li = document.getElementById('linkInput'), b = document.getElementById('queueBtn');
    if (!li || !b) return 'no control';
    li.value = 'https://youtu.be/' + vid; b.click(); return 'clicked';
  }, id);
  const store = (page) => page.evaluate(() => { try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).map((x) => x.id); } catch (e) { return null; } });
  const painted = (page) => page.evaluate(() => [...document.querySelectorAll('#queueList > li')]
    .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim())
    .filter((t) => /^Video [a-z]{11}/.test(t))
    .map((t) => t.slice(6, 17)));

  await add(p, 'aaaaaaaaaaa');
  await p.waitForTimeout(900);
  await add(B, 'bbbbbbbbbbb');
  await B.waitForTimeout(900);

  // the same instant: both tabs add before either write lands
  await Promise.all([add(p, 'ccccccccccc'), add(B, 'ddddddddddd')]);
  await p.waitForTimeout(2500);
  const after = await store(p);
  assert.ok(after && after.indexOf('ccccccccccc') >= 0 && after.indexOf('ddddddddddd') >= 0,
    'both rows are in the store after two tabs add at the same moment: ' + JSON.stringify(after));
  const aPainted = await painted(p), bPainted = await painted(B);
  assert.ok(aPainted.indexOf('ccccccccccc') >= 0 && aPainted.indexOf('ddddddddddd') >= 0,
    'the first tab shows both rows: ' + JSON.stringify(aPainted));
  assert.ok(bPainted.indexOf('ccccccccccc') >= 0 && bPainted.indexOf('ddddddddddd') >= 0,
    'the second tab shows both rows: ' + JSON.stringify(bPainted));

  console.log('PASS multitab-rows store=' + JSON.stringify(after) + ' A=' + JSON.stringify(aPainted) + ' B=' + JSON.stringify(bPainted));
  await B.close();
  process.exit(0);
}).catch((e) => { console.log('FAILED ' + (e && e.message || e)); process.exit(1); });
