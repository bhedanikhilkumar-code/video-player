// GUARD-BUDGET: 60 s - measured 19 s alone on this box on 2026-12-31 10:5x; it boots the page once and watches
// shifts for 4 s, and the landing load is on top of that. Round 17066 (lane w27) raised it from 20 s.
/* Round 11118, from main: the late-shift guard has used 0.05 since round 8988, and 0.05 was ours - a preference, not a
   promise. The published threshold for Cumulative Layout Shift is "0.1 or less" for a good experience, with "greater than
   0.25" poor (web.dev/articles/cls, checked 2026-12-17: "To provide a good user experience, sites should strive to have a
   CLS score of 0.1 or less"). That page also defines what the score is: the LARGEST SESSION WINDOW, a burst of shifts with
   less than one second between each and at most five seconds in total - not the biggest single shift.

   This guard now measures the standard rather than a single entry: it collects every shift after first paint, builds the
   session windows the definition describes, and compares the largest window to 0.1. The old 0.05-on-one-entry reading made
   the page look worse than it is and made the bar impossible to reach without removing movement the standard accepts.

   Round 11120, from main: before it reports a number it asserts that the page it measured is the page it means to measure -
   every foldable section has its .sec-body wrapper and its toggle, which is what the foldable-sections script creates at
   about 1.5 s. The first version of this guard did not, and four runs of a page whose foldable script had a syntax error
   came back at 0.064 to 0.075 and read as a layout fix: with the feature off, there was less to move. A number from a page
   where the feature did not run is not a bad number, it is not a number.

   Where the page stands on the tip this landed: the largest session window is 0.10 to 0.14 across runs, outside the good
   band. Two entries: the library tools row growing as the bundle adds buttons to it, and the wrap itself.
*/
const assert = require('assert');
const harness = require('./round538-harness.cjs');

const GOOD = 0.1;              // web.dev/articles/cls: "Good CLS values are 0.1 or less"
const POOR = 0.25;             // the same page: "Poor values are greater than 0.25"
const GAP_MS = 1000;           // "less than 1-second in between each shift"
const WINDOW_MS = 5000;        // "a maximum of 5 seconds for the total window duration"
const AFTER_MS = 500;

(async () => {
  await harness(async ({ p }) => {
    await p.setViewportSize({ width: 1280, height: 900 });
    await p.addInitScript(() => {
      window.__shifts = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.hadRecentInput) continue;
          if (e.startTime < 500) continue;
          window.__shifts.push({value: Number(e.value.toFixed(4)), at: Math.round(e.startTime)});
        }
      }).observe({type: 'layout-shift', buffered: true});
    });

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(4000);

    // Round 11120, from main: a number from a page where the feature did not run is not a bad number, it is not a number.
    // The foldable-sections script re-parents each section's content into a .sec-body it creates; if that script throws,
    // the page has fewer shifts and reads BETTER, which is how a broken page passed four runs as a layout fix. So the
    // subject is asserted first: every foldable section must have its wrapper, and the wrapper must be where the script
    // puts it, before a CLS is reported at all.
    const subject = await p.evaluate(() => {
      const ids = ['backgroundHelp', 'dl', 'study261', 'lp', 'library', 'help'];
      return ids.map((id) => {
        const sec = document.getElementById(id);
        const body = document.getElementById(id + '-body');
        return {id, section: !!sec, body: !!body, toggle: !!(sec && sec.querySelector('.sec-toggle'))};
      });
    });
    const missing = subject.filter((x) => !x.section || !x.body || !x.toggle);
    assert.deepStrictEqual(missing, [],
      'the foldable sections did not run on this page, so this number would describe a page with a feature switched off: ' +
      JSON.stringify(missing) + '. Nothing about the shift is being reported from this run.');

    const shifts = await p.evaluate(() => window.__shifts);
    shifts.sort((a, b) => a.at - b.at);

    // the session windows the standard defines: a gap of a second or more starts a new one, and a window never runs past
    // five seconds from its first shift
    const windows = [];
    let cur = null;
    for (const s of shifts) {
      if (!cur || s.at - cur.last > GAP_MS || s.at - cur.start >= WINDOW_MS) {
        cur = {start: s.at, last: s.at, sum: 0, entries: []};
        windows.push(cur);
      }
      cur.sum = Number((cur.sum + s.value).toFixed(4));
      cur.last = s.at;
      cur.entries.push(s);
    }
    const worst = windows.reduce((a, w) => (w.sum > a.sum ? w : a), {sum: 0, entries: [], start: 0});
    const biggest = shifts.reduce((a, s) => Math.max(a, s.value), 0);

    assert.ok(worst.sum <= GOOD,
      'the largest session window is ' + worst.sum + ' starting at ' + worst.start + ' ms, above the good band of ' +
      GOOD + ' (web.dev/articles/cls: "Good CLS values are 0.1 or less"; poor is above ' + POOR + '). ' +
      'Its shifts: ' + JSON.stringify(worst.entries) + '. All shifts: ' + JSON.stringify(shifts));

    console.log('OK round11118: largest session window ' + worst.sum + ' (good is <= ' + GOOD + ', poor is > ' + POOR +
      '), ' + shifts.length + ' shift(s) in ' + windows.length + ' window(s), biggest single ' + biggest +
      '. Standard: web.dev/articles/cls.');
  });
})().catch((e) => { console.log('FAIL ' + (e && e.message)); process.exit(1); });
