// Round 16674 (w31): Queue this day queues the day's rows the size set aside too.
//
// Measured on the tip that carries 16360 at 390x844, the history size at 20, the store holding 25 rows all from today:
// "Queue this day" added 20 videos to the queue - the other 5 rows of that same day, which the size set aside, were left
// out of the queue the chip names after the day.
//
// The guard pins, at 390 and at 320: the queue carries every row of the day the device holds, the note counts them - and
// a day next to another day's set-aside rows queues only its own.
// Guard note (this round): the note is now captured by a MutationObserver installed before the click (the first
// /added to queue/ match) and the click waits for a visible, stable box, because polling the toast after the click
// missed the line on a repaint twice (16581 click timeout, 16592 toast read) on trees whose work was right. The four
// cases, the positive control and the mutation check are unchanged - only the read was made deterministic.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
function oneDay() {
  const h = [];
  for (let i = 0; i < 25; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  return h;
}
function twoDays() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'dayvid' + String(i).padStart(5, '0'), title: 'today video ' + i, ts: now - i * 60000, t: 40, dur: 600, done: false });
  for (let i = 0; i < 5; i++) h.push({ id: 'oldvid' + String(i).padStart(5, '0'), title: 'old video ' + i, ts: now - 3 * DAY - i * 60000, t: 40, dur: 600, done: false });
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
    const queueDay = async () => {
      // The note is captured, not polled: the observer is installed before the click and keeps the first text that
      // says the line, so a repaint that empties the toast afterwards cannot lose it. Polling after the click missed
      // the line on a repaint twice (16581, 16592) on trees that had done the work.
      await p.evaluate(() => {
        window.__note46 = '';
        const grab = () => {
          const t = document.getElementById('vpToast');
          const txt = t ? (t.textContent || '').trim() : '';
          if (!window.__note46 && /added to queue/.test(txt)) window.__note46 = txt;
        };
        window.__noteObs46 = new MutationObserver(grab);
        window.__noteObs46.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
        grab();
      });
      const chip = p.locator('#histList .hist-day-q').first();
      await chip.waitFor({ state: 'visible', timeout: 30000 });
      // A stable box: the same rect on two consecutive frames, so the click lands on the chip and not mid-scroll.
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
      await p.waitForFunction(() => !!(window.__note46 && /added to queue/.test(window.__note46)), null, { timeout: 20000 });
      return p.evaluate(() => {
        if (window.__noteObs46) window.__noteObs46.disconnect();
        const st = JSON.parse(localStorage.getItem('vp-library.v1'));
        return { toast: window.__note46 || '', queue: (st.queue || []).map((x) => x.id) };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(oneDay());
      const out = await queueDay();
      assert.equal(out.queue.length, 25, '(' + width + ') the queue carries all twenty-five rows of the day: ' + JSON.stringify(out.queue.length));
      for (let i = 20; i < 25; i++) {
        const id = 'dayvid' + String(i).padStart(5, '0');
        assert.ok(out.queue.indexOf(id) >= 0, '(' + width + ') the row the size set aside is queued: ' + id);
      }
      assert.match(out.toast, /25 videos added to queue/, '(' + width + ') the note counts them: ' + JSON.stringify(out.toast));
    }

    // a day next to another day's set-aside rows queues only its own
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(twoDays());
    const other = await queueDay();
    assert.equal(other.queue.length, 20, 'the queue carries today\'s twenty rows: ' + JSON.stringify(other.queue.length));
    assert.equal(other.queue.filter((id) => /^oldvid/.test(id)).length, 0, 'and none of the other day\'s set-aside rows: ' + JSON.stringify(other.queue));
    console.log('PASS queue-this-day-queues-the-rows-the-size-set-aside: the whole day is queued, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
