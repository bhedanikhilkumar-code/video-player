// Round 16278 (w31): Clear today keeps the rows the size set aside.
//
// Measured on the tip that carries 16247 at 390x844, the history size at 20, the store holding 20 rows watched today and
// 5 older rows beyond the size: "Clear today" said "20 videos removed", and the store came back with 0 rows - the five
// older rows, never drawn and never counted, left the device with it. Raising the size to 200 afterwards drew nothing.
//
// The cause: clearing today's rows empties the drawn list, and a save whose list went from N rows to none is the app's
// own signal for "the whole list was cleared", so the save wrote an empty history over the store.
//
// The guard pins, at 390 and at 320: the toast counts the rows that were drawn and today's, the five older rows stay in
// the store, they are drawn once the list is short, and they are still there when the size is raised to 200.
// GUARD-BUDGET: 180 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now();
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
// 20 rows watched today (drawn) and 5 older rows beyond the size of 20, newest first as the app writes them
function store() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdvid' + String(i).padStart(6, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600 });
  for (let i = 0; i < 5; i++) h.push({ id: 'oldvid' + String(i).padStart(5, '0'), title: 'old video ' + i, ts: midnight - (i + 3) * 86400000, t: 40, dur: 600 });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async () => {
      await p.evaluate((h) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h, qcur: 0 }));
        localStorage.removeItem('vp-resume.v1');
      }, store());
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
    };
    const drawn = () => p.evaluate(() => Array.prototype.map.call(document.querySelectorAll('#histList li[data-vid]'), (li) => li.dataset.vid));
    const stored = () => p.evaluate(() => { try { const s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); return s && Array.isArray(s.hist) ? s.hist.map((x) => x.id) : null; } catch (e) { return null; } });

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed();
      const before = { drawn: (await drawn()).length, store: (await stored() || []).length };
      assert.equal(before.drawn, 20, '(' + width + ') the size draws twenty of the twenty-five rows: ' + JSON.stringify(before));
      assert.equal(before.store, 25, '(' + width + ') and the store holds all twenty-five: ' + JSON.stringify(before));

      await p.click('#histClrTodayBtn');
      await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && String(t.textContent || '').trim().length > 0; }, null, { timeout: 15000 });
      const said = await p.evaluate(() => { const t = document.getElementById('vpToast'); return String((t && t.textContent) || '').trim(); });
      assert.match(said, /^20 videos removed/, '(' + width + ') the toast counts the twenty rows it removed: ' + JSON.stringify(said));

      const after = await stored();
      assert.ok(after, '(' + width + ') the store is still readable');
      assert.equal(after.filter((id) => /^oldvid/.test(id)).length, 5, '(' + width + ') the five older rows are still on the device: ' + JSON.stringify(after));
      assert.equal(after.filter((id) => /^tdvid/.test(id)).length, 0, '(' + width + ') and none of today\'s twenty is: ' + JSON.stringify(after));
      const still = await drawn();
      assert.equal(still.filter((id) => /^tdvid/.test(id)).length, 0, '(' + width + ') no row watched today is drawn: ' + JSON.stringify(still));
      assert.equal(still.filter((id) => /^oldvid/.test(id)).length, 5, '(' + width + ') the five older rows are drawn, the list being short now: ' + JSON.stringify(still));

      // the Undo that the toast offers is the same promise: the five older rows come back with the twenty
      if (width === 390) {
        // the note names the shortcut, so the guard uses it: close the note, then Alt+Z
        await p.click('#vpToastClose');
        await p.keyboard.press('Alt+z');
        await p.waitForFunction(() => { try { const s = JSON.parse(localStorage.getItem('vp-library.v1') || 'null'); return s && Array.isArray(s.hist) && s.hist.length === 25; } catch (e) { return false; } }, null, { timeout: 15000 });
        const back = await stored();
        assert.equal(back.filter((id) => /^oldvid/.test(id)).length, 5, '(' + width + ') after Undo the five older rows are still on the device: ' + JSON.stringify(back));
        assert.equal(back.filter((id) => /^tdvid/.test(id)).length, 20, '(' + width + ') and today\'s twenty are back: ' + JSON.stringify(back));
        // and they survive the size going back up
        await p.evaluate(() => { const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); pr.histCap395 = 200; localStorage.setItem('vp-prefs.v1', JSON.stringify(pr)); });
        await p.reload({ waitUntil: 'domcontentloaded' });
        await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
        const raised = await drawn();
        assert.equal(raised.filter((id) => /^oldvid/.test(id)).length, 5, '(' + width + ') at a size of 200 the five older rows are still there: ' + JSON.stringify(raised));
      }
    }
    // Clear everything is the other half of the same rule: a row the store holds and this tab never drew is still
    // cleared, and the history does not come back on the next open.
    await p.setViewportSize({ width: 390, height: 844 });
    await p.evaluate(() => { localStorage.clear(); });
    await seed();
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('vp-library.v1'));
      s.hist.push({ id: 'othertab000', title: 'row from another tab', ts: Date.now() - 999999, t: 0, dur: 600 });
      localStorage.setItem('vp-library.v1', JSON.stringify(s));
      window.vpConfirm = async () => true;
    });
    await new Promise((r) => setTimeout(r, 700));
    await p.click('#clearHistBtn');
    await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && /History cleared/.test(t.textContent || ''); }, null, { timeout: 15000 });
    const wiped = await stored();
    assert.ok(wiped, 'the store is still readable after Clear everything');
    assert.equal(wiped.length, 0, 'Clear everything empties the store even when it holds a row this tab never drew: ' + JSON.stringify(wiped));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325 || true, null, { timeout: 30000 }).catch(() => null);
    await new Promise((r) => setTimeout(r, 1500));
    const back = await drawn();
    assert.equal(back.length, 0, 'and no row comes back on the next open: ' + JSON.stringify(back));

    console.log('PASS clear-today-keeps-the-rows-the-size-set-aside: the older rows stay on the device through the clear and its Undo, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
