// Round 13456 (w11): the Data estimate card counts the watching it has.
//
// The card summed the month's raw seconds and then printed the time through the app's floor, so a month holding 0.4 s read
// "This month: about 1 MB (0 sec watched)" - the "0 sec" round 9606 called false - while the panel above it read "Today:
// under a minute". Rounds 13425, 13427 and 13434 gave that rule to the week card, the month card and the Month report; this
// is the card that names the month's watching and was left behind. The data estimate keeps its own 1 MB floor (a guess about
// data, not a time); only the time follows the rule.
//
// Measured on the base (2fed3e62) through the app's own path: one play (the app's own play counter) and 0.4 s of watching
// (the app's own accrual), the panel reads "Today: under a minute" and the card reads "This month: about 1 MB (0 sec watched)".
// After: "This month: about 1 MB (under a minute watched)", and a month of whole seconds still prints its time.
// GUARD-BUDGET: 40 s - measured 18.9 s in this box's own pool on 2026-12-26, plus margin.
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p, boot }) => {
    await boot();
    await p.waitForTimeout(1200);
    await p.evaluate(() => {
      localStorage.clear();
      localStorage.setItem('vp-library.v1', JSON.stringify({
        queue: [], favs: [], later: [], qcur: 0,
        hist: [{ id: 'bbbbbbbbbbb', title: 'Beta', done: true }, { id: 'ccccccccccc', title: 'Gamma' }],
      }));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = 'en'; pr.upnextSecs = 0;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);

    const watch = async (secs) => {
      await p.evaluate((d) => {
        window.__vpStatsAdd8825(d, 'dQw4w9WgXcQ');
        window.dispatchEvent(new Event('pagehide'));
      }, secs);
      await p.waitForTimeout(400);
    };
    // The card paints on its own toggle and through the app's paint registry; both are the app's own path.
    const estimate = async () => {
      const el = await p.$('#dataEstCard');
      assert.ok(el, 'the controls carry the Data estimate card');
      await el.evaluate((n) => { n.open = true; n.dispatchEvent(new Event('toggle')); });
      await p.waitForTimeout(300);
      await p.evaluate(() => { (window.__statsPaint9908 || []).forEach((f) => { try { f(); } catch (e) {} }); });
      await p.waitForTimeout(200);
      return p.evaluate(() => {
        const m = document.getElementById('dataEstMain');
        return m ? (m.textContent || '').replace(/\s+/g, ' ').trim() : '[missing]';
      });
    };
    const today = () => p.evaluate(() => ((document.getElementById('statsToday') || {}).textContent || '').trim());

    // One play, and less than a second of watching: the app's own play counter and its own accrual, with the sub-second
    // delta a player's first tick carries.
    await p.evaluate(() => { window.__vpCountPlay7539('dQw4w9WgXcQ', true); });
    await watch(0.4);
    assert.match(await today(), /under a minute/,
      'the panel calls this state watching - "Today: under a minute" - and that is the fact the card has to agree with');

    const sub = await estimate();
    assert.match(sub, /under a minute/,
      'the Data estimate does not call a month it watched "0 sec" - the panel above it says "Today: under a minute" about the '
      + 'same watching. It read: ' + JSON.stringify(sub));
    assert.ok(!/\b0 sec\b/.test(sub), 'and it does not print "0 sec" for that watching: ' + JSON.stringify(sub));

    // And the whole seconds it does have still read as seconds.
    await watch(2.6);
    const whole = await estimate();
    assert.match(whole, /\(3 sec watched\)/,
      'a month of whole seconds still prints its time: ' + JSON.stringify(whole));
  });
  console.log('round13456: the data estimate counts the watching it has');
})().catch((e) => { console.error('round13456 FAIL: ' + (e && e.message)); process.exit(1); });
