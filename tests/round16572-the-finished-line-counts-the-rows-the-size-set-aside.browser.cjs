// Round 16572 (w31): the history finished line counts the rows the size set aside too.
//
// Measured on the tip at 390x844, the history size at 20, the store holding 20 rows from today (5 finished) and 5
// finished rows from three days ago that the size sets aside: the line under Recently watched read
// "5 / at least 20 finished" - a device holding ten finished videos out of twenty-five.
//
// The guard pins, at 390 and at 320: the line counts the whole history the device holds, and the count of a history
// with nothing set aside is unchanged.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
// 20 rows watched today, 5 of them finished, plus 5 finished rows from three days ago that the size of 20 sets aside
function mixedRows() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: i < 5 ? 600 : 40, dur: 600, done: i < 5 });
  for (let i = 0; i < 5; i++) h.push({ id: 'heldfin' + String(i).padStart(4, '0'), title: 'held finished ' + i, ts: midnight - 3 * DAY - i * 1000, t: 600, dur: 600, done: true });
  return h;
}
// 20 rows watched today, 5 finished, nothing set aside
function plainRows() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: i < 5 ? 600 : 40, dur: 600, done: i < 5 });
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
      await p.evaluate(() => { const x = document.getElementById('vpToastClose'); if (x) x.click(); });
      return p.evaluate(() => {
        const line = document.getElementById('histFinLine');
        return { line: line ? (line.textContent || '').trim() : 'NO LINE', hidden: line ? line.hidden : null,
          drawn: document.querySelectorAll('#histList li[data-vid]').length, all: window.__vpHistAll395().length, held: window.__vpHeldRows395() };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      const out = await seed(mixedRows());
      assert.equal(out.held, 5, '(' + width + ') the size sets five rows aside: ' + JSON.stringify(out));
      assert.equal(out.line, '10 / at least 25 finished', '(' + width + ') the line counts the whole history: ' + JSON.stringify(out.line));
    }

    // a history with nothing set aside reads exactly as it did
    await p.setViewportSize({ width: 390, height: 844 });
    const plain = await seed(plainRows());
    assert.equal(plain.held, 0, 'nothing is set aside: ' + JSON.stringify(plain));
    assert.equal(plain.line, '5 / at least 20 finished', 'the count of a plain history is unchanged: ' + JSON.stringify(plain.line));
    console.log('PASS the-finished-line-counts-the-rows-the-size-set-aside: the line counts the whole history, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
