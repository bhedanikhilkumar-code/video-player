// Round 16551 (w31): the This week chip queues the rows the size set aside too.
//
// Measured on the tip that carries the Today-chip round at 390x844, the history size at 20, the store holding 20 rows
// from today and 5 from three days ago: the "This week" chip added 20 videos to the queue and left the other 5 rows of
// that same week out.
//
// The guard pins, at 390 and at 320: the queue carries every row watched in the last seven days the device holds, the
// note counts them - and rows older than the week are not swept in.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
// 20 rows watched today, drawn, and 5 rows from three days ago that the size sets aside - one week, 25 rows
function weekRows() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 40, dur: 600, done: false });
  for (let i = 0; i < 5; i++) h.push({ id: 'wkoldvid' + String(i).padStart(3, '0'), title: 'three days ago ' + i, ts: midnight - 3 * DAY - i * 1000, t: 40, dur: 600, done: false });
  return h;
}
// 20 rows watched today, drawn, and 5 rows from twelve days ago that are outside the week
function oldRows() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 40, dur: 600, done: false });
  for (let i = 0; i < 5; i++) h.push({ id: 'olddayvid' + String(i).padStart(2, '0'), title: 'twelve days ago ' + i, ts: midnight - 12 * DAY - i * 1000, t: 40, dur: 600, done: false });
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
      // The chip is clicked only when its own state says it is ready: present, visible, enabled, and its box the same on
      // two reads in a row. A click on a layout that was still settling hung in a landing at 2da5a2741.
      const ready = () => p.waitForFunction(() => {
        const b = document.getElementById('histWeekBtn');
        if (!b) return false;
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height) return false;
        const cs = getComputedStyle(b);
        if (b.disabled || cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false;
        const k = [r.x, r.y, r.width, r.height].join(',');
        const same = window.__vpChipBox === k;
        window.__vpChipBox = k;
        return same;
      }, null, { timeout: 20000, polling: 100 });
      let last = null;
      for (let i = 0; i < 3; i++) {
        await ready();
        try { await p.click('#histWeekBtn'); last = null; break; } catch (e) { last = e; }
      }
      if (last) throw last;
      await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && /added to the queue|Nothing in history/.test(t.textContent || ''); }, null, { timeout: 15000 });
      return p.evaluate(() => {
        const st = JSON.parse(localStorage.getItem('vp-library.v1'));
        const t = document.getElementById('vpToast');
        return { toast: t ? (t.textContent || '').trim() : '', queue: (st.queue || []).map((x) => x.id) };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(weekRows());
      const out = await press();
      assert.equal(out.queue.length, 25, '(' + width + ') the queue carries all twenty-five rows of the week: ' + JSON.stringify(out.queue.length));
      for (let i = 0; i < 5; i++) {
        const id = 'wkoldvid' + String(i).padStart(3, '0');
        assert.ok(out.queue.indexOf(id) >= 0, '(' + width + ') the row the size set aside is queued: ' + id);
      }
      assert.match(out.toast, /25 videos added to the queue/, '(' + width + ') the note counts them: ' + JSON.stringify(out.toast));
    }

    // rows older than the week are not swept in
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(oldRows());
    const other = await press();
    assert.equal(other.queue.length, 20, 'the queue carries the week\'s twenty rows: ' + JSON.stringify(other.queue.length));
    assert.equal(other.queue.filter((id) => /^olddayvid/.test(id)).length, 0, 'and none of the rows older than the week: ' + JSON.stringify(other.queue));
    console.log('PASS the-week-chip-queues-the-rows-the-size-set-aside: the whole week is queued, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
