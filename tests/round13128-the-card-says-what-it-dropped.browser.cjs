// Round 13128 (w12, timers lane): 13072's card keeps the newest six events and said nothing about the rest, so a night with nine
// writes showed six lines and read as the whole night. The store now counts what it drops and the card says so.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13128-the-card-says-what-it-dropped.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    const boot = async () => {
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    };
    const write = (n) => p.evaluate((count) => {
      localStorage.removeItem('vp-away.v1'); localStorage.removeItem('vp-away-seen.v1'); localStorage.removeItem('vp-away-dropped.v1');
      for (let i = 0; i < count; i++) window.__vpAwayLog('sleep');
    }, n);
    const card = async () => {
      await p.evaluate(() => { const old = document.getElementById('vpAway'); if (old) old.remove(); window.__vpAwayCard(); });
      await p.waitForFunction(() => !!document.getElementById('vpAway'), null, { timeout: 20000 });
      return p.evaluate(() => {
        const c = document.getElementById('vpAway');
        return {
          lines: [].map.call(c.querySelectorAll('#vpAwayList li'), (li) => (li.textContent || '').replace(/\s+/g, ' ').trim()),
          more: (document.getElementById('vpAwayMore') || {}).textContent || ''
        };
      });
    };

    // 1) nine writes: six lines shown, and the card says three are not
    await boot();
    await write(9);
    const nine = await card();
    assert.match(nine.more, /Older timer events are not shown: 3/, 'the card says three older events are not shown (' + JSON.stringify(nine.lines) + ')');
    assert.equal(nine.lines.length, 7, 'six events and one line about the rest are on the card (' + JSON.stringify(nine.lines) + ')');
    assert.equal(nine.lines[0].indexOf('Older timer events'), 0, 'and that line comes first, before the events it is about (' + JSON.stringify(nine.lines[0]) + ')');
    assert.equal(nine.lines.filter((t) => /sleep timer paused|sleep timer ended/.test(t)).length, 6, 'with the newest six events under it (' + JSON.stringify(nine.lines) + ')');

    // 2) four writes: nothing was dropped, so nothing is said
    await write(4);
    const four = await card();
    assert.equal(four.lines.length, 4, 'four events, four lines (' + JSON.stringify(four.lines) + ')');
    assert.equal(four.more, '', 'and no line about earlier events, because none were dropped (' + JSON.stringify(four.more) + ')');

    // 3) the count is said once: it is cleared when the card renders, so it does not come back on a store that dropped nothing since
    await write(9);
    await card();
    await p.evaluate(() => { localStorage.removeItem('vp-away.v1'); localStorage.removeItem('vp-away-seen.v1'); window.__vpAwayLog('sleep'); window.__vpAwayLog('alarm'); });
    const again = await card();
    assert.equal(again.lines.length, 2, 'two new events, two lines (' + JSON.stringify(again.lines) + ')');
    assert.equal(again.more, '', 'and the three it said before are not said again (' + JSON.stringify(again.more) + ')');

    // 4) one dropped event reads right: a full store loses one per new write, and the line says one, not "1 ... events"
    await write(7);
    const one = await card();
    assert.match(one.more, /Older timer events are not shown: 1/, 'a single dropped event is said in the same sentence (' + JSON.stringify(one.lines) + ')');

    console.log('PASS the card says what it dropped, stays quiet when nothing was, and says it once');
  });
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });
