// Round 16648 (w31): the Today chip queues the rows the size set aside too.
//
// Measured on the tip that carries 16360 at 390x844, the history size at 20, the store holding 25 rows all from today:
// the "Today" chip added 20 videos to the queue - the other 5 rows of that same day, which the size set aside, were left
// out of the chip whose own description is "queues everything watched since midnight".
//
// The guard pins, at 390 and at 320: the queue carries every row watched today the device holds, the note counts them -
// and yesterday's set-aside rows are not swept in.
// Guard note (this round): the note is now captured by a MutationObserver installed before the click (the first
// /added to the queue|Nothing in history/ match) and the click waits for a visible, stable box, because polling the
// toast after the click missed the line on a repaint on the sibling kit. The cases, the positive control and the
// mutation check are unchanged - only the read was made deterministic.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
// 25 rows all watched today, of which the size of 20 draws 20 and sets 5 aside
function todayRows() {
  const h = [];
  for (let i = 0; i < 25; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 40, dur: 600, done: false });
  return h;
}
// 20 rows watched today, drawn, and 5 rows watched yesterday that the size sets aside
function mixedRows() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 40, dur: 600, done: false });
  for (let i = 0; i < 5; i++) h.push({ id: 'oldvid' + String(i).padStart(5, '0'), title: 'yesterday video ' + i, ts: midnight - DAY + 60000 - i * 1000, t: 40, dur: 600, done: false });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (h) => {
      await p.evaluate((rows) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: rows, qcur: 0 }));
      }, h);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => { const x = document.getElementById('vpToastClose'); if (x) x.click(); });
    };
    const press = async () => {
      // The note is captured, not polled: the observer is installed before the click and keeps the first text that
      // says the line, so a repaint that empties the toast afterwards cannot lose it. Polling the toast after the
      // click missed the line on a repaint twice on the sibling kit (16581 click timeout, 16592 toast read) on trees
      // whose work was right.
      await p.evaluate(() => {
        window.__note47 = '';
        const grab = () => {
          const t = document.getElementById('vpToast');
          const txt = t ? (t.textContent || '').trim() : '';
          if (!window.__note47 && /added to the queue|Nothing in history/.test(txt)) window.__note47 = txt;
        };
        window.__noteObs47 = new MutationObserver(grab);
        window.__noteObs47.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
        grab();
      });
      const chip = p.locator('#histTodayBtn').first();
      await chip.waitFor({ state: 'visible', timeout: 30000 });
      await chip.evaluate((el) => new Promise((res) => {
        let prev = null;
        const tick = () => {
          const r = el.getBoundingClientRect();
          const k = [r.x, r.y, r.width, r.height].map(Math.round).join(',');
          if (prev === k) return res();
          prev = k;
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }));
      await chip.click({ timeout: 45000 });
      await p.waitForFunction(() => !!(window.__note47 && /added to the queue|Nothing in history/.test(window.__note47)), null, { timeout: 20000 });
      return p.evaluate(() => {
        if (window.__noteObs47) window.__noteObs47.disconnect();
        const st = JSON.parse(localStorage.getItem('vp-library.v1'));
        return { toast: window.__note47 || '', queue: (st.queue || []).map((x) => x.id) };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(todayRows());
      const out = await press();
      assert.equal(out.queue.length, 25, '(' + width + ') the queue carries all twenty-five rows watched today: ' + JSON.stringify(out.queue.length));
      for (let i = 20; i < 25; i++) {
        const id = 'dayvid' + String(i).padStart(5, '0');
        assert.ok(out.queue.indexOf(id) >= 0, '(' + width + ') the row the size set aside is queued: ' + id);
      }
      assert.match(out.toast, /25 videos added to the queue/, '(' + width + ') the note counts them: ' + JSON.stringify(out.toast));
    }

    // yesterday's set-aside rows are not swept in
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(mixedRows());
    const other = await press();
    assert.equal(other.queue.length, 20, 'the queue carries today\'s twenty rows: ' + JSON.stringify(other.queue.length));
    assert.equal(other.queue.filter((id) => /^oldvid/.test(id)).length, 0, 'and none of yesterday\'s: ' + JSON.stringify(other.queue));
    console.log('PASS the-today-chip-queues-the-rows-the-size-set-aside: the whole day is queued, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
