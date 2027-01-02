// Round 16595 (w31): the rating backlog counts the rows the size set aside.
//
// Measured on the tip at 390x844, the history size at 20, the store holding 25 unrated rows (20 drawn, 5 set aside by the
// size): the "Rate backlog" card read "20 videos have no rating yet - Showing 5 of 20." over twenty-five unrated videos.
//
// The guard pins, at 390 and at 320: the card counts every unrated row the device holds, and a history with nothing set
// aside reads exactly as it did.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
// 25 unrated rows from today, of which the size of 20 draws 20 and sets 5 aside
function oneDay() {
  const h = [];
  for (let i = 0; i < 25; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 40, dur: 600, done: false });
  return h;
}
// 20 unrated rows from today, nothing set aside
function plainDay() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 40, dur: 600, done: false });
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
        const e = document.getElementById('rbCount');
        return { line: e ? (e.textContent || '').trim() : 'NO', held: window.__vpHeldRows395(), all: window.__vpHistAll395().length };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      const out = await seed(oneDay());
      assert.equal(out.held, 5, '(' + width + ') the size sets five rows aside: ' + JSON.stringify(out));
      assert.match(out.line, /25 videos have no rating yet/, '(' + width + ') the backlog counts all twenty-five: ' + JSON.stringify(out.line));
      assert.match(out.line, /Showing 5 of 25/, '(' + width + ') and the rest of the pile: ' + JSON.stringify(out.line));
    }

    // a history with nothing set aside reads exactly as it did
    await p.setViewportSize({ width: 390, height: 844 });
    const plain = await seed(plainDay());
    assert.equal(plain.held, 0, 'nothing is set aside: ' + JSON.stringify(plain));
    assert.match(plain.line, /20 videos have no rating yet/, 'the plain backlog is unchanged: ' + JSON.stringify(plain.line));
    console.log('PASS the-rate-backlog-counts-the-rows-the-size-set-aside: the backlog counts the whole history, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
