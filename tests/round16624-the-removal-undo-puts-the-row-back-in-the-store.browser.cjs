// Round 16624 (w31): the Undo under "Removed from history" puts the row back in the store.
//
// Measured on the tip at 390x844, the history size at 20, 25 rows in the store: remove a row from Recently watched and
// press the note's Undo - the note says "History restored", the list holds the row again, and the store still holds 24,
// so the next open loses it.
//
// The guard pins, at 390 and at 320: the Undo brings the store back to 25 and it survives a reload; and the removal
// itself still takes the row out.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now();
// 25 rows from today, of which the size of 20 draws 20 and sets 5 aside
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
    const store = () => p.evaluate(() => JSON.parse(localStorage.getItem('vp-library.v1')).hist.length);

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed();
      await p.click('#histList li[data-vid="tdayvid0000"] .lib-act-remove');
      await p.waitForFunction(() => JSON.parse(localStorage.getItem('vp-library.v1')).hist.length === 24, null, { timeout: 15000 });
      assert.equal(await store(), 24, '(' + width + ') the removal takes the row out');
      const clicked = await p.evaluate(() => {
        const t = document.getElementById('vpToast'); if (!t) return false;
        const b = t.querySelector('.vp-undo') || Array.from(t.querySelectorAll('button')).find((x) => /undo/i.test(x.textContent || ''));
        if (!b) return false; b.click(); return true;
      });
      assert.equal(clicked, true, '(' + width + ') the note offers its Undo');
      await new Promise((r) => setTimeout(r, 1500));
      assert.equal(await store(), 25, '(' + width + ') the Undo puts the row back in the store');
      await p.reload({ waitUntil: 'domcontentloaded' });
      await new Promise((r) => setTimeout(r, 2500));
      assert.equal(await store(), 25, '(' + width + ') and it survives a reload');
    }
    console.log('PASS the-removal-undo-puts-the-row-back-in-the-store: the Undo is real, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
