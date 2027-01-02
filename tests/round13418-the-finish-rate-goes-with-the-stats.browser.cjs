// Round 13418 (w11): the Watch insights line drew its finish rate from the library's history, which the stats card's own
// Clear does not touch - so after Clear the panel read "Nothing counted yet. Watch a video and your stats appear here."
// directly over a finish rate and a started count. One sentence saying nothing has been counted, the next one counting.
// Measured on the base (b36113c0) through the app's own path: a real play writes the stats ("5 sec watched · 2 YouTube
// plays"), the insight line reads "Finish rate: 33% · 3 started", and after the card's Clear the totals empty while the
// rate stays.
// After: the rate is a record earned from the watch data and goes with it - round 7640's rule for the best streak - and it
// returns with the next play, because the history it describes is still there.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [{ id: 'dQw4w9WgXcQ', title: 'A' }, { id: 'aqz-KE-bpKQ', title: 'B' }],
        favs: [],
        hist: [{ id: 'ccccccccccc', title: 'C', done: true }, { id: 'ddddddddddd', title: 'D', done: true }, { id: 'eeeeeeeeeee', title: 'E' }],
        later: [], qcur: 0,
      }));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.upnextSecs = 0; pr.autoCont = true;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1400);
    await fake.install(p);
    const loadAndPlay = async () => {
      await p.evaluate(() => {
        const inp = document.querySelector('#url, #linkInput, input[type="url"]');
        inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
      await p.waitForFunction(() => [...document.querySelectorAll('iframe')].some((f) => /youtube/.test(f.src)), null, { timeout: 30000 });
      assert.ok(await fake.waitForCommand(p, 'setVolume', 15000), 'the app is talking to the player');
      await p.waitForTimeout(4000);
    };
    const lines = () => p.evaluate(() => ({
      total: (document.getElementById('statsTotal') || {}).textContent || '',
      insight: (document.getElementById('statsInsight') || {}).textContent || '',
    }));

    await loadAndPlay();
    const before = await lines();
    assert.match(before.total, /play/, 'the card has counted the play: ' + JSON.stringify(before.total));
    assert.match(before.insight, /Finish rate/, 'and the insight line carries the finish rate beside it: ' + JSON.stringify(before.insight));

    // The card's own Clear. Nothing else is touched: the history stays.
    const clr = await p.$('#statsClear');
    assert.ok(clr, 'the stats card carries its Clear');
    await clr.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(200);
    await clr.click();
    await p.waitForTimeout(1200);

    const after = await lines();
    assert.match(after.total, /Nothing counted yet/,
      'Clear empties the totals, as it always has: ' + JSON.stringify(after.total));
    assert.ok(!/Finish rate/.test(after.insight),
      'the insight line does not keep a finish rate over a panel that says nothing has been counted - on the base it reads '
      + '"Finish rate: ..." right under "Nothing counted yet". It said: ' + JSON.stringify(after.insight));

    // And the rate comes back with the next play, because the history it describes was never cleared.
    await loadAndPlay();
    const again = await lines();
    assert.match(again.insight, /Finish rate/,
      'a new play brings the rate back with the data it describes: ' + JSON.stringify(again.insight));
  });
  console.log('round13418: the finish rate goes with the stats it was earned from, and comes back with the next play');
})().catch((e) => { console.error('round13418 FAIL: ' + (e && e.message)); process.exit(1); });
