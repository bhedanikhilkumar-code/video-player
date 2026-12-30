// Round %NUM% (w31): Remove and Keep reach the rows the search drew from beyond the size.
//
// Measured on the tip at 390x844, the history size at 20, the store holding 25 rows (20 drawn, 5 set aside). Searching a
// word only the set-aside rows carry shows the "older entries match this word - Show them" chip; pressing it draws those
// rows into the list, marked "older entry". On those rows Remove did nothing at all (no note, row stayed, store still 25
// after a reload) and Keep did nothing at all - both looked the row up in lib.hist, where a set-aside row is not.
//
// The guard pins: Remove takes the store row, says so, Undo puts it back, and the removal survives a reload; Keep turns
// the store row over and the chip comes back kept.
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
    const seed = async (resume) => {
      await p.evaluate(({ rows, resume }) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
        if (resume) localStorage.setItem('vp-resume.v1', JSON.stringify(resume));
      }, { rows: rows(), resume: resume || null });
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
      return { n: hist.length, zebra: hist.filter((x) => /^zebravid/.test(x.id)).map((x) => x.id), kept: hist.filter((x) => x && x.keep320 === true).map((x) => x.id) };
    });

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed();
      await showThem();
      await p.click('#histList li[data-vid="zebravid000"] .lib-act-remove');
      const said = await sayWithin(/Removed from history/);
      assert.match(said, /Removed from history/, '(' + width + ') the chip says what it did: ' + JSON.stringify(said));
      const sumLine = await p.evaluate(() => { const e = document.getElementById('libSearchMsg'); return e ? (e.textContent || '').trim() : ''; });
      assert.match(sumLine, /Showing 4 of 24/, '(' + width + ') the search summary counts the removal: ' + JSON.stringify(sumLine));
      const gone = await store();
      assert.equal(gone.n, 24, '(' + width + ') the store lost the row: ' + JSON.stringify(gone));
      assert.equal(gone.zebra.length, 4, '(' + width + ') and it is that row: ' + JSON.stringify(gone.zebra));
      // Undo puts it back
      await p.evaluate(() => { const x = document.getElementById('vpToastClose'); if (x) x.click(); });
      await p.keyboard.press('Alt+z');
      await new Promise((r) => setTimeout(r, 1200));
      const back = await store();
      assert.equal(back.n, 25, '(' + width + ') Undo puts the row back: ' + JSON.stringify(back));
      assert.equal(back.zebra.length, 5, '(' + width + ') the same row: ' + JSON.stringify(back.zebra));
      await p.reload({ waitUntil: 'domcontentloaded' });
      await new Promise((r) => setTimeout(r, 2500));
      const afterReload = await store();
      assert.equal(afterReload.n, 25, '(' + width + ') and it survives a reload: ' + JSON.stringify(afterReload));
    }

    // Keep on a row the search drew
    await p.setViewportSize({ width: 390, height: 844 });
    await seed();
    await showThem();
    await p.click('#histList li[data-vid="zebravid000"] .pin-chip');
    const keepSaid = await sayWithin(/Kept in history|No longer kept/);
    assert.match(keepSaid, /Kept in history|No longer kept/, 'the Keep chip says what it did: ' + JSON.stringify(keepSaid));
    const kept = await store();
    assert.equal(kept.n, 25, 'the row is still there: ' + JSON.stringify(kept));
    assert.ok(kept.kept.indexOf('zebravid000') >= 0, 'the store row is kept: ' + JSON.stringify(kept.kept));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await new Promise((r) => setTimeout(r, 2500));
    const keptAfter = await store();
    assert.ok(keptAfter.kept.indexOf('zebravid000') >= 0, 'and it is still kept after a reload: ' + JSON.stringify(keptAfter.kept));
    // removing the older entry the resume box points at takes the record with it, and Undo puts it back
    await p.setViewportSize({ width: 390, height: 844 });
    await seed({ id: 'zebravid000', t: 120 });
    const hadResume = await p.evaluate(() => localStorage.getItem('vp-resume.v1'));
    assert.ok(hadResume && /zebravid000/.test(hadResume), 'the resume box points at the older entry: ' + JSON.stringify(hadResume));
    await showThem();
    await p.click('#histList li[data-vid="zebravid000"] .lib-act-remove');
    await sayWithin(/Removed from history/);
    const resumeGone = await p.evaluate(() => localStorage.getItem('vp-resume.v1'));
    assert.equal(resumeGone, null, 'the record goes with the row: ' + JSON.stringify(resumeGone));
    // the toast's own Undo control (Alt+Z needs the toast alive, and the search box has focus here)
    const undoClicked = await p.evaluate(() => {
      const t = document.getElementById('vpToast'); if (!t) return false;
      const b = Array.from(t.querySelectorAll('button, a')).find((x) => /undo/i.test(x.textContent || ''));
      if (!b) return false; b.click(); return true;
    });
    assert.equal(undoClicked, true, 'the note offers its Undo');
    await new Promise((r) => setTimeout(r, 1500));
    const resumeBack = await p.evaluate(() => localStorage.getItem('vp-resume.v1'));
    assert.ok(resumeBack && /zebravid000/.test(resumeBack), 'Undo puts the record back: ' + JSON.stringify(resumeBack));
    console.log('PASS remove-and-keep-reach-the-rows-the-search-drew: both chips act on the store rows, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
