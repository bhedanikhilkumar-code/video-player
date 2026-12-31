// Round 13349 (w11): "Line up my evening" is the one length-aware surface that reads lengths from a single store.
// laterPlanBuild filtered its pool with infoCache[id].dur, which only a play in THIS session fills, while every other
// length-aware path asks queueRowDur - which reads the play cache, then the history row, then the row's own dur. So a
// person whose lengths the app already knows (the saved row carries one, or the video was played in an earlier session
// and its history row kept it) is told "Lengths are not learned yet - play a saved video once, then Line up my evening
// can fit videos to your time." That is a sentence telling them to do the thing they have already done, printed above
// rows the app can measure.
// Measured on the base (app-1.27bd2ce9ed): four saved videos whose lengths are known - 720/600/480 on the saved rows and
// 300 only on the history row of the fourth - the library lists all four, and the click answers with the "not learned"
// line and no plan at all.
// After the fix the same click with a 5 min budget lists "1. Watched one · ~5 min" (the video known only from its history
// row) and "Plan total: ~5 min / 5 min"; with 20 min it lists "1. Saved one · ~12 min" and "2. Saved three · ~8 min".
// GUARD-BUDGET: 90 s
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13349-the-plan-knows-the-lengths.browser.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const LATER = [
  { id: 'aaaaaaaaaaa', title: 'Saved one', name: 'Saved one', dur: 720 },
  { id: 'bbbbbbbbbbb', title: 'Saved two', name: 'Saved two', dur: 600 },
  { id: 'ccccccccccc', title: 'Saved three', name: 'Saved three', dur: 480 },
  // Saved, and played once in an earlier session: the row itself carries no length, the history row carries 300.
  { id: 'ddddddddddd', title: 'Watched one', name: 'Watched one' },
];
const HIST = [{ id: 'ddddddddddd', title: 'Watched one', name: 'Watched one', dur: 300, done: true }];

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate(({ later, hist }) => {
      localStorage.clear();
      localStorage.setItem('vp-library.v1', JSON.stringify({
        videos: later.concat(hist), queue: [], qcur: null, later: later, favs: [], hist: hist,
      }));
    }, { later: LATER, hist: HIST });
    await p.reload({ waitUntil: 'load' });
    await p.waitForTimeout(2000);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(500);

    const rows = await p.evaluate(() => {
      const list = document.getElementById('laterList');
      return list ? Array.from(list.children).map((c) => c.textContent.replace(/\s+/g, ' ').trim().slice(0, 40)) : null;
    });
    assert.equal(rows && rows.length, 4, 'the four saved videos are listed before the plan is asked: ' + JSON.stringify(rows));

    const plan = async (mins) => {
      await p.evaluate((m) => {
        const s = document.getElementById('laterPickMin');
        s.value = m;
        s.dispatchEvent(new Event('input', { bubbles: true }));
        s.dispatchEvent(new Event('change', { bubbles: true }));
      }, mins);
      await p.waitForTimeout(200);
      const btn = await p.$('#laterPlanBtn');
      assert.ok(btn, 'the "Line up my evening" button is on the library');
      await btn.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(250);
      await btn.click();
      await p.waitForTimeout(700);
      return p.evaluate(() => {
        const list = document.getElementById('laterPlanList');
        return {
          msg: (document.getElementById('laterPlanMsg') || {}).textContent || '',
          total: (document.getElementById('laterPlanTotal') || {}).textContent || '',
          list: list ? Array.from(list.children).map((c) => c.textContent.replace(/\s+/g, ' ').trim()) : [],
        };
      });
    };
    const clear = async () => {
      await p.evaluate(() => { const b = document.getElementById('laterPlanClearBtn'); if (b) b.click(); });
      await p.waitForTimeout(200);
    };

    // The red assertion. The app knows all four lengths - three from the saved rows, one from its history row - so the
    // plan cannot answer that it has not learned them.
    const five = await plan('5');
    assert.ok(!/not learned/i.test(five.msg),
      'the plan answered "' + five.msg + '" while the app already knows every length it needs: the saved rows carry '
      + '720/600/480 s and the history row of "Watched one" carries 300 s, and queueRowDur reads all three stores');
    // The history-only row is the case a person meets after a reload: saved, played once before, length known from history.
    assert.deepEqual(five.list, ['1. Watched one · ~5 min'],
      'a 5 min budget fits exactly the video whose length is known only from its history row: ' + JSON.stringify(five.list));
    assert.match(five.total, /Plan total: ~5 min \/ 5 min/, 'the total names the budget it was asked for');
    await clear();

    const twenty = await plan('20');
    assert.ok(!/not learned/i.test(twenty.msg), 'the plan still refuses at a 20 min budget: "' + twenty.msg + '"');
    assert.deepEqual(twenty.list, ['1. Saved one · ~12 min', '2. Saved three · ~8 min'],
      'a 20 min budget fills exactly from the lengths on the saved rows: ' + JSON.stringify(twenty.list));
    assert.match(twenty.total, /Plan total: ~20 min \/ 20 min/, 'the total adds up to the budget');

    // Shape: the plan reads the app's one length reader, not a store of its own.
    const html = fs.readFileSync('index.html', 'utf8');
    const bundle = (html.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
    assert.ok(bundle, 'index.html names the app bundle');
    const src = fs.readFileSync(bundle, 'utf8');
    const at = src.indexOf('function laterPlanBuild(');
    assert.ok(at > 0, 'laterPlanBuild is in the bundle');
    const end = src.indexOf('\n(function () {', at);
    assert.ok(end > at, 'laterPlanBuild ends before the next top-level block');
    const body = src.slice(at, end);
    assert.ok(/queueRowDur\(/.test(body), 'the plan asks queueRowDur for the lengths it fits');
    assert.ok(!/infoCache\[it\.id\]\.dur/.test(body), 'the plan no longer reads infoCache alone for a length');
  });
  console.log('round13349: the plan knows the lengths - the saved rows, the history row and the play cache all count');
})().catch((e) => { console.error('round13349 FAIL: ' + (e && e.message)); process.exit(1); });
