// Round 16612 (w31): Clear history counts the rows it removes from the store too.
//
// Measured on the tip at 390x844, the history size at 20, the store holding 25 rows (20 drawn, 5 set aside by the
// size): Clear history emptied the store - 25 rows gone - and the note read "History cleared · 20 videos", the count
// of the rows the list drew.
//
// The guard pins, at 390 and at 320: the note names every row the clear removed, and a store with nothing set aside
// reads exactly as it did.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
// 20 rows from today, drawn, and 5 rows from three days ago that the size of 20 sets aside
function heldRows() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 600, dur: 600, done: true });
  for (let i = 0; i < 5; i++) h.push({ id: 'heldfin' + String(i).padStart(4, '0'), title: 'held finished ' + i, ts: midnight - 3 * DAY - i * 1000, t: 600, dur: 600, done: true });
  return h;
}
// 20 rows from today, nothing set aside
function plainRows() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 600, dur: 600, done: true });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (rows) => {
      await p.evaluate(({ rows }) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
      }, { rows });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => {
        const x = document.getElementById('vpToastClose'); if (x) x.click();
        window.vpConfirm = async function () { return true; };
      });
      return p.evaluate(() => ({ held: window.__vpHeldRows395(), all: window.__vpHistAll395().length }));
    };
    const clear = async () => {
      await p.click('#clearHistBtn');
      await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && /History cleared/.test(t.textContent || ''); }, null, { timeout: 15000 });
      return p.evaluate(() => {
        const st = JSON.parse(localStorage.getItem('vp-library.v1'));
        const t = document.getElementById('vpToast');
        return { store: (st.hist || []).length, toast: t ? (t.textContent || '').trim() : '' };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      const seeded = await seed(heldRows());
      assert.equal(seeded.held, 5, '(' + width + ') the size sets five rows aside: ' + JSON.stringify(seeded));
      const out = await clear();
      assert.equal(out.store, 0, '(' + width + ') the store is empty after the clear: ' + JSON.stringify(out.store));
      assert.match(out.toast, /25 videos/, '(' + width + ') the note names all twenty-five removed: ' + JSON.stringify(out.toast));
    }

    // a store with nothing set aside reads exactly as it did
    await p.setViewportSize({ width: 390, height: 844 });
    const plain = await seed(plainRows());
    assert.equal(plain.held, 0, 'nothing is set aside: ' + JSON.stringify(plain));
    const done = await clear();
    assert.equal(done.store, 0, 'the store is empty: ' + JSON.stringify(done.store));
    assert.match(done.toast, /20 videos/, 'the note names the twenty it removed: ' + JSON.stringify(done.toast));
    console.log('PASS clear-history-counts-the-rows-the-store-held: the note counts every row the clear removed, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
