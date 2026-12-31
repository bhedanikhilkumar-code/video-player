// Round 16573 (w31): the Continue watching card reaches the rows the size set aside.
//
// Measured on the tip at 390x844, the history size at 20, the store holding 20 finished rows from today and 5
// half-watched rows from three days ago (120 s of 600, set aside by the size): the card read "Nothing to continue yet.
// Watch any video for 10 seconds and it will wait for you here." over five videos the device holds, left in the middle.
//
// The guard pins, at 390 and at 320: the card lists the half-watched rows the size set aside, and a rotation with
// nothing set aside lists exactly what it did.
// GUARD-BUDGET: 240 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const now = Date.now(), DAY = 86400000;
const midnight = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
// 20 finished rows from today, drawn, and 5 half-watched rows from three days ago that the size of 20 sets aside
function heldHalf() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: 600, dur: 600, done: true });
  for (let i = 0; i < 5; i++) h.push({ id: 'halfwat' + String(i).padStart(4, '0'), title: 'half watched ' + i, ts: midnight - 3 * DAY - i * 1000, t: 120, dur: 600, done: false });
  return h;
}
// 20 rows from today, 5 of them half watched and drawn, nothing set aside
function drawnHalf() {
  const h = [];
  for (let i = 0; i < 20; i++) h.push({ id: 'tdayvid' + String(i).padStart(4, '0'), title: 'today video ' + i, ts: Math.min(now, midnight + 60000) - i * 1000, t: i < 5 ? 120 : 600, dur: 600, done: i >= 5 });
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
        const ul = document.getElementById('continueList');
        const empty = document.getElementById('continueEmpty');
        return { held: window.__vpHeldRows395(), all: window.__vpHistAll395().length,
          rows: ul ? Array.from(ul.querySelectorAll('li')).map((li) => li.getAttribute('data-vid') || (li.textContent || '').trim()) : [],
          emptyHidden: empty ? empty.hidden : null };
      });
    };

    for (const width of [390, 320]) {
      await p.setViewportSize({ width, height: 844 });
      const out = await seed(heldHalf());
      assert.equal(out.held, 5, '(' + width + ') the size sets five rows aside: ' + JSON.stringify(out));
      assert.equal(out.rows.length, 5, '(' + width + ') the card lists the five half-watched rows: ' + JSON.stringify(out.rows));
      const joined = out.rows.join(' | ');
      for (let i = 0; i < 5; i++) {
        assert.match(joined, new RegExp('half watched ' + i + '|halfwat' + String(i).padStart(4, '0')), '(' + width + ') the row the size set aside is on the card: ' + i + ' in ' + JSON.stringify(out.rows));
      }
      assert.equal(out.emptyHidden, true, '(' + width + ') the empty line is gone: ' + JSON.stringify(out.emptyHidden));
    }

    // a rotation with nothing set aside lists exactly what it did
    await p.setViewportSize({ width: 390, height: 844 });
    const plain = await seed(drawnHalf());
    assert.equal(plain.held, 0, 'nothing is set aside: ' + JSON.stringify(plain));
    assert.equal(plain.rows.length, 5, 'the drawn half-watched rows are on the card: ' + JSON.stringify(plain.rows));
    assert.equal(plain.emptyHidden, true, 'and the empty line stays hidden: ' + JSON.stringify(plain.emptyHidden));
    console.log('PASS the-continue-card-reaches-the-rows-the-size-set-aside: the card lists the whole rotation, at 390 and at 320');
  });
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
