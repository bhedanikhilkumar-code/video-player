// Round 13488 (w11): the daily goal counts the watching it has.
//
// The daily goal line floored today's seconds before it asked whether the day held anything, so a day holding 0.4 s of
// watching read "Today's goal: No watching / 15 min (0%)" while the Today line right above it read "Today: under a minute"
// about the same watching. Round 9606's rule - watching that floors to no whole second is "under a minute", never
// "No watching" - reached the panel, its chart, the calendar and the saved files, and rounds 13425, 13427, 13434, 13456 and
// 13481 gave it to the week card, the month card, the Month report, the Data estimate and the weekly goal line. This is the
// daily goal line, the last surface of the pair.
//
// Measured on the base through the app's own path: one play and 0.4 s of watching, the panel reads "Today: under a minute"
// and the goal line reads "Today's goal: No watching / 15 min (0%)". After: "under a minute", and a day of whole seconds
// still prints its time.
// GUARD-BUDGET: 90 s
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
        hist: [{ id: 'bbbbbbbbbbb', title: 'Beta', done: true, ts: Date.now() }],
      }));
      const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
      pr.lang = 'en'; pr.upnextSecs = 0; pr.goalMin = 15; pr.weekGoalMin = 0;
      localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(1500);

    const watch = async (secs) => {
      await p.evaluate((d) => {
        window.__vpStatsAdd8825(d, 'dQw4w9WgXcQ');
        window.dispatchEvent(new Event('pagehide'));
      }, secs);
      await p.waitForTimeout(300);
      // The app's own repaint path: every paint the language switch runs, which is where both goal lines are registered.
      await p.evaluate(() => { (window.__relang || []).forEach((f) => { try { f(); } catch (e) {} }); });
      await p.waitForTimeout(200);
    };
    const line = (id) => p.evaluate((i) => {
      const el = document.getElementById(i);
      return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '[missing]';
    }, id);

    // One play, and less than a second of watching: the app's own play counter and its own accrual.
    await p.evaluate(() => { window.__vpCountPlay7539('dQw4w9WgXcQ', true); });
    await watch(0.4);

    const today = await line('statsToday');
    assert.match(today, /under a minute/,
      'the panel calls this state watching - "Today: under a minute" - and that is the fact the goal line has to agree with. It read: ' + JSON.stringify(today));

    const goal = await line('goalStatus');
    assert.ok(!/No watching/.test(goal),
      'the daily goal does not deny a day it watched - the Today line right above it says "under a minute" about the same watching. It read: ' + JSON.stringify(goal));
    assert.match(goal, /under a minute/,
      'and it says the watching it has: ' + JSON.stringify(goal));

    // And a day of whole seconds still prints its time.
    await watch(2.6);
    const whole = await line('goalStatus');
    assert.match(whole, /Today's goal: 3 sec \/ 15 min \(0%\)/,
      'a day of whole seconds still prints its time against the goal: ' + JSON.stringify(whole));
  });
  console.log('round13488: the daily goal counts the watching it has');
})().catch((e) => { console.error('round13488 FAIL: ' + (e && e.message)); process.exit(1); });
