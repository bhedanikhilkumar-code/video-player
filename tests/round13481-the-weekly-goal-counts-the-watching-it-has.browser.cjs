// Round 13481 (w11): the weekly goal counts the watching it has.
//
// The weekly goal line floored each day of the week before adding them up, so a week holding 0.4 s of watching summed to
// nothing and the line said "This week: No watching / 3 hr (0%)" while the panel a few lines above it read "This week:
// under a minute" about the same watching. Round 9606's rule - watching that floors to no whole second is "under a
// minute", never "No watching" - reached the panel, its chart, the calendar and the saved files, and rounds 13425, 13427,
// 13434 and 13456 gave it to the week card, the month card, the Month report and the Data estimate. This is the last line
// that prints a week's watching and it was left behind.
//
// Measured on the base through the app's own path: one play and 0.4 s of watching (the app's own accrual), the panel reads
// "This week: under a minute" and the goal line reads "This week: No watching / 3 hr (0%)". After: "under a minute", and a
// week of whole seconds still prints its time.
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
      pr.lang = 'en'; pr.upnextSecs = 0; pr.goalMin = 0; pr.weekGoalMin = 180;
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

    const week = await line('statsWeek');
    assert.match(week, /under a minute/,
      'the panel calls this state watching - "This week: under a minute" - and that is the fact the goal line has to agree with. It read: ' + JSON.stringify(week));

    const goal = await line('wgoalStatus');
    assert.ok(!/No watching/.test(goal),
      'the weekly goal does not deny a week it watched - the panel above it says "under a minute" about the same watching. It read: ' + JSON.stringify(goal));
    assert.match(goal, /under a minute/,
      'and it says the watching it has: ' + JSON.stringify(goal));

    // And a week of whole seconds still prints its time.
    await watch(2.6);
    const whole = await line('wgoalStatus');
    assert.match(whole, /This week: 3 sec \/ 3 hr \(0%\)/,
      'a week of whole seconds still prints its time against the goal: ' + JSON.stringify(whole));
  });
  console.log('round13481: the weekly goal counts the watching it has');
})().catch((e) => { console.error('round13481 FAIL: ' + (e && e.message)); process.exit(1); });
