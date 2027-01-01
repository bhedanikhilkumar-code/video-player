// Round %NUM% (w31): the Remove chip takes a row the search drew from the store.
//
// Measured on the tip at 390x844, the history size at 20, the store holding 25 rows (20 drawn, 5 set aside). Searching a
// word only the set-aside rows carry shows the "Show them" chip; pressing it draws those rows, marked "older entry".
// On such a row the Remove chip did nothing at all: no note, the row stayed, the store still held all 25 rows after a
// reload, and no Undo was offered.
//
// This guard pins Remove only: the chip says what it did, the store loses that row, the search summary counts it, the
// removal survives a reload, and the note's Undo puts the row back and it survives a reload too.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
// 20 finished rows from today, drawn, and 5 half-watched rows from three days ago that the size of 20 sets aside
function rows() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 600, dur: 600, done: true });
  for (let i = 0; i < 5; i++) h.push({ id: 'zebravid' + String(i).padStart(3, '0'), title: 'zebra clip ' + i, ts: midnight - 3 * DAY - i * 1000, t: 120, dur: 600, done: false });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async () => {
      await p.evaluate(({ rows }) => {
        localStorage.clear(); sessionStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
      }, { rows: rows() });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => {
        const x = document.getElementById('vpToastClose'); if (x) x.click();
        window.vpConfirm = async function () { return true; };
      });
    };
    const showThem = async () => {
      await p.fill('#libSearch', 'zebra');
      await p.waitForFunction(() => !!document.querySelector('.hist-held-show'), null, { timeout: 15000 });
      await p.click('.hist-held-show');
      await p.waitForFunction(() => !!document.querySelector('#histList li[data-vid="zebravid000"]'), null, { timeout: 15000 });
      await p.evaluate(() => { window.__vpRemoveArm14416 = 0; window.__vpRemoveMoved14416 = true; });
      return p.evaluate(() => { const e = document.getElementById('libSearchMsg'); return e ? (e.textContent || '').trim() : ''; });
    };
    const sayWithin = async (re) => p.evaluate(async ({ src }) => {
      const rx = new RegExp(src);
      const t0 = Date.now();
      while (Date.now() - t0 < 6000) {
        const t = document.getElementById('vpToast');
        const txt = t ? (t.textContent || '').trim() : '';
        if (rx.test(txt)) return txt;
        await new Promise((r) => setTimeout(r, 100));
      }
      const t = document.getElementById('vpToast');
      return t ? (t.textContent || '').trim() : '';
    }, { src: re.source });
    const store = async () => p.evaluate(() => {
      const st = JSON.parse(localStorage.getItem('vp-library.v1'));
      const hist = st.hist || [];
      return { n: hist.length, zebra: hist.filter((x) => /^zebravid/.test(x.id)).length };
    });
    const summary = async () => p.evaluate(() => { const e = document.getElementById('libSearchMsg'); return e ? (e.textContent || '').trim() : ''; });
    const clickUndo = async () => p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (!t) return false;
      const b = Array.from(t.querySelectorAll('button, a')).find((x) => /undo/i.test(x.textContent || ''));
      if (!b) return false; b.click(); return true;
    });

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed();
      const sumBefore = await showThem();
      assert.match(sumBefore, /History 5/, '(' + width + ') the summary counts the drawn history rows before the removal: ' + JSON.stringify(sumBefore));
      await p.click('#histList li[data-vid="zebravid000"] .lib-act-remove');
      const said = await sayWithin(/Removed from history/);
      assert.match(said, /Removed from history/, '(' + width + ') the chip says what it did: ' + JSON.stringify(said));
      const gone = await store();
      assert.equal(gone.n, 24, '(' + width + ') the store lost the row: ' + JSON.stringify(gone));
      assert.equal(gone.zebra, 4, '(' + width + ') and it is that row: ' + JSON.stringify(gone));
      const sumAfter = await summary();
      assert.match(sumAfter, /Showing 4 of 24/, '(' + width + ') the search summary counts the removal: ' + JSON.stringify(sumAfter));
      assert.match(sumAfter, /Continue watching 4/, '(' + width + ') and the Continue card no longer counts the row: ' + JSON.stringify(sumAfter));
      assert.equal(await clickUndo(), true, '(' + width + ') the note offers its Undo');
      await new Promise((r) => setTimeout(r, 1500));
      const back = await store();
      assert.equal(back.n, 25, '(' + width + ') Undo puts the row back: ' + JSON.stringify(back));
      assert.equal(back.zebra, 5, '(' + width + ') the same row: ' + JSON.stringify(back));
      const sumBack = await summary();
      assert.match(sumBack, /Showing 5 of 25/, '(' + width + ') and the summary counts it again: ' + JSON.stringify(sumBack));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await new Promise((r) => setTimeout(r, 2500));
      const afterReload = await store();
      assert.equal(afterReload.n, 25, '(' + width + ') and it survives a reload: ' + JSON.stringify(afterReload));
    }

    console.log('PASS the-remove-chip-takes-a-row-the-search-drew: the store row goes, the note says so, Undo puts it back, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
