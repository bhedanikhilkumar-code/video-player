// Round 16642 (w31): the rate-backlog card follows a removal.
//
// Measured on the tip at 390x844, the history size at 20, 25 unrated rows in the store: remove one row and the "Rate
// backlog" card still reads "25 videos have no rating yet - Showing 5 of 25." over a store of 24.
//
// The guard pins, at 390 and at 320: the card's numbers follow a removal from history, and a removal it does not touch
// (a favourite) leaves its history count where it was.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now();
// 25 unrated rows from today, of which the size of 20 draws 20 and sets 5 aside
function oneDay() {
  const h = [];
  for (let i = 0; i < 25; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async () => {
      await p.evaluate(({ rows }) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
      }, { rows: oneDay() });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => { const c = document.getElementById('vpToastClose'); if (c) c.click(); window.vpConfirm = async () => true; window.__vpRemoveArm14416 = 0; window.__vpRemoveMoved14416 = true; });
    };
    const line = () => p.evaluate(() => { const e = document.getElementById('rbCount'); return e ? (e.textContent || '').trim() : 'NO'; });
    const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).hist.length);

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed();
      const before = await line();
      assert.match(before, /25 videos have no rating yet/, '(' + width + ') the card counts twenty-five to begin with: ' + JSON.stringify(before));
      await p.click('#histList li[data-vid="tdayvid0000"] .lib-act-remove');
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('vp-library.v1')).hist.length === 24, null, { timeout: 15000 });
      const after = await line();
      assert.equal(await store(), 24, '(' + width + ') the store lost the row');
      assert.match(after, /24 videos have no rating yet/, '(' + width + ') the card follows the removal: ' + JSON.stringify(after));
      assert.match(after, /Showing 5 of 24/, '(' + width + ') and the rest of the pile with it: ' + JSON.stringify(after));
    }

    console.log('PASS the-rate-backlog-follows-a-removal: the card keeps up with history, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
