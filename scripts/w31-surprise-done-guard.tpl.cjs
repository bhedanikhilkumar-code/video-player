// Round %NUM% (w31): the Watch later dice skips the finished videos the size set aside.
//
// Measured on the current tip at 390x844, the history size at 20, the store holding 20 rows from today and 5 finished
// rows from three days ago (set aside by the size), Watch later holding "held finished 0" (that finished video) and
// "unwatched one" (never watched): the dice chip, whose own description is "plays a random unwatched pick", played
// "held finished 0" - a video the person had already finished.
//
// The guard pins, at 390 and at 320: the dice never picks the finished video whose history row the size set aside, and
// it still picks the unwatched one - with a drawn finished row as the control that already worked.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
// 20 rows watched today (drawn) and 5 finished rows from three days ago, which the size of 20 sets aside
function heldFinished(drawnDone) {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 40, dur: 600, done: drawnDone && i === 0 });
  for (let i = 0; i < 5; i++) h.push({ id: 'heldfin' + String(i).padStart(4, '0'), title: 'held finished ' + i, ts: midnight - 3 * DAY - i * 1000, t: 600, dur: 600, done: true });
  return h;
}

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    const seed = async (hist, later) => {
      await p.evaluate(({ rows, saved }) => {
        localStorage.clear();
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', histCap395: 20 }));
        localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: saved, hist: rows, qcur: 0 }));
      }, { rows: hist, saved: later });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => document.querySelectorAll('#histList li[data-vid]').length > 0, null, { timeout: 60000 });
      await p.evaluate(() => {
        const x = document.getElementById('vpToastClose'); if (x) x.click();
        Math.random = function () { return 0; };
      });
    };
    const press = async () => {
      // The Watch later card sits far down a long page; scroll it into view and give the click room on a loaded box
      // (measured on a combined tree: a plain click timed out at 8 s with the chip 16 000 px down the page).
      await p.evaluate(() => { const b = document.getElementById('laterSurpriseBtn'); if (b) b.scrollIntoView({ block: 'center' }); });
      await new Promise((r) => setTimeout(r, 400));
      await p.click('#laterSurpriseBtn', { timeout: 25000 });
      await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return t && /Surprise|Load a different video first|Nothing saved/.test(t.textContent || ''); }, null, { timeout: 15000 });
      return p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').trim() : ''; });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      await seed(heldFinished(false), [{ id: 'heldfin0000', title: 'held finished 0' }, { id: 'unwatched01', title: 'unwatched one' }]);
      const toast = await press();
      assert.ok(!/held finished 0/.test(toast), '(' + width + ') the dice does not play the finished video the size set aside: ' + JSON.stringify(toast));
      assert.match(toast, /unwatched one/, '(' + width + ') it plays the unwatched one: ' + JSON.stringify(toast));
    }

    // control: a finished row the list draws was already skipped, and still is
    await p.setViewportSize({ width: 390, height: 844 });
    await seed(heldFinished(true), [{ id: 'tdayvid0000', title: 'today video 0' }, { id: 'unwatched01', title: 'unwatched one' }]);
    const control = await press();
    assert.ok(!/today video 0/.test(control), 'the drawn finished video is skipped: ' + JSON.stringify(control));
    assert.match(control, /unwatched one/, 'and the unwatched one is played: ' + JSON.stringify(control));
    console.log('PASS the-watch-later-dice-skips-the-finished-rows-the-size-set-aside: the unwatched pick is unwatched, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
