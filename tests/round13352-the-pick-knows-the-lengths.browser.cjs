// Round 13352 (w11): "Pick for me" is the twin of round 13349's "Line up my evening" - it read lengths from the play
// cache alone (infoCache[id].dur), which only a play in THIS session fills, while every other length-aware path asks
// queueRowDur, which reads the play cache, then the history row, then the row's own dur. So a person whose lengths the app
// already knows was told "Lengths are not learned yet - play a saved video once, then Pick for me can fit it to your
// time." over rows that carry the lengths.
// Measured on the base (7bc3f7ea, app-1.da9e44f4c6): four saved videos whose lengths are known - 720/600/480 on the saved
// rows and 300 only on the history row of the fourth - the library lists all four, and the click answers the "not learned"
// sentence with the Play/Another row still hidden.
// After the fix, at 20 min: "Best fit for your 20 min: Saved one · ~12 min" with the row shown; at 5 min: "Best fit for
// your 5 min: Watched one · ~5 min" - the video whose length only its history row knows.
// GUARD-BUDGET: 90 s
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13352-the-pick-knows-the-lengths.browser.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

const LATER = [
  { id: 'aaaaaaaaaaa', title: 'Saved one', name: 'Saved one', dur: 720 },
  { id: 'bbbbbbbbbbb', title: 'Saved two', name: 'Saved two', dur: 600 },
  { id: 'ccccccccccc', title: 'Saved three', name: 'Saved three', dur: 480 },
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
    assert.equal(rows && rows.length, 4, 'the four saved videos are listed before the picker is asked: ' + JSON.stringify(rows));

    const pick = async (mins) => {
      await p.evaluate((m) => {
        const s = document.getElementById('laterPickMin');
        s.value = m;
        s.dispatchEvent(new Event('input', { bubbles: true }));
        s.dispatchEvent(new Event('change', { bubbles: true }));
      }, mins);
      await p.waitForTimeout(200);
      const btn = await p.$('#laterPickBtn');
      assert.ok(btn, 'the "Pick for me" button is on the library');
      await btn.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await p.waitForTimeout(250);
      await btn.click();
      await p.waitForTimeout(600);
      return p.evaluate(() => {
        const act = document.getElementById('laterPickAct');
        return {
          msg: (document.getElementById('laterPickMsg') || {}).textContent || '',
          shown: !!(act && !act.hidden),
        };
      });
    };

    const twenty = await pick('20');
    assert.ok(!/not learned/i.test(twenty.msg),
      'the picker answered "' + twenty.msg + '" while the app already knows every length it needs: the saved rows carry '
      + '720/600/480 s and the history row of "Watched one" carries 300 s, and queueRowDur reads all three stores');
    assert.equal(twenty.msg, 'Best fit for your 20 min: Saved one · ~12 min',
      'a 20 min budget picks the longest video that fits the lengths on the saved rows');
    assert.ok(twenty.shown, 'the Play/Another row is shown with the pick, not left hidden');

    const five = await pick('5');
    assert.ok(!/not learned/i.test(five.msg), 'the picker still refuses at a 5 min budget: "' + five.msg + '"');
    assert.equal(five.msg, 'Best fit for your 5 min: Watched one · ~5 min',
      'a 5 min budget fits exactly the video whose length is known only from its history row');
    assert.ok(five.shown, 'the Play/Another row is shown for the history-only pick');

    const html = fs.readFileSync('index.html', 'utf8');
    const bundle = (html.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
    assert.ok(bundle, 'index.html names the app bundle');
    const src = fs.readFileSync(bundle, 'utf8');
    const at = src.indexOf('function laterPickDo(');
    assert.ok(at > 0, 'laterPickDo is in the bundle');
    const end = src.indexOf('\n  (window.__relang', at);
    assert.ok(end > at, 'laterPickDo ends before the next block');
    const body = src.slice(at, end);
    assert.ok(/queueRowDur\(/.test(body), 'the picker asks queueRowDur for the lengths it fits');
    assert.ok(!/infoCache\[it\.id\]\.dur/.test(body), 'the picker no longer reads infoCache alone for a length');
  });
  console.log('round13352: the picker knows the lengths - the saved rows, the history row and the play cache all count');
})().catch((e) => { console.error('round13352 FAIL: ' + (e && e.message)); process.exit(1); });
