// Round 8367 (worker 4): the OS reduced-motion setting stops animations, not only transitions.
//
// The app has three ways to ask for less motion: the OS setting, `html.calm-motion` and `html.low-fx`, the last two from
// the user's own preferences. calm-motion and low-fx each neutralise motion for every element in one rule, so a new
// animation inherits the behaviour. The OS setting looked like the odd one out: `@media (prefers-reduced-motion: reduce)
// { * { transition: none !important } }` stops transitions for everything and says nothing about animations, which are
// covered one selector at a time. A static count backed that up - 123 animation names in the file never appear near a
// reduce block.
//
// MEASURED, THE APP IS ALREADY CORRECT, and the static count was the wrong instrument for the fourth time this week.
// With the media feature emulated the way the OS reports it, 0 rendered elements animate; with the feature off, 71 do.
// The reason is in the CSS: the animations that are not individually overridden are declared inside
// `@media (prefers-reduced-motion: no-preference)` blocks, so they never exist for a person who asked for less motion.
// A name appearing far from a reduce block in the file says nothing about which media query it lives under.
//
// So this file asserts the property and keeps it: with the OS setting on, no rendered element has an animation long
// enough to be seen. The negative control runs the same collector with the feature off and requires it to find motion,
// so a collector that cannot see an animation cannot pass this file. Counts are printed by the run, not written down.
//
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const fx = require('./vp-fixtures.cjs');

  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    // reduceMotion is deliberately absent: this is about the operating-system setting, not the app's own switch.
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light' }));
  });
  await p.goto(origin + '?cb=r8367', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.evaluate(() => {
    document.documentElement.style.scrollBehavior = 'auto';
    document.querySelectorAll('details').forEach((d) => { d.open = true; });
    document.querySelectorAll('.sec-collapsed').forEach((s) => s.classList.remove('sec-collapsed'));
  });
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1500);

  await p.evaluate(() => {
    window.__r8367Collect = function () {
      const SECONDS = (v) => {
        const s = (v || '').trim();
        if (!s) return 0;
        if (s.endsWith('ms')) return parseFloat(s) / 1000;
        return parseFloat(s) || 0;
      };
      const rendered = (e) => {
        if (e.closest('[hidden]')) return false;
        if (typeof e.checkVisibility === 'function' && !e.checkVisibility()) return false;
        return e.getClientRects().length > 0;
      };
      const moving = [];
      for (const e of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(e);
        const name = (cs.animationName || '').trim();
        if (!name || name === 'none') continue;
        if (!rendered(e)) continue;
        const dur = SECONDS(cs.animationDuration);
        const iter = (cs.animationIterationCount || '').trim();
        // A one-shot animation whose whole run is a few milliseconds is the app's own way of saying "no motion"
        // (that is exactly what html.low-fx * does), so it counts as stopped.
        if (dur <= 0.05) continue;
        moving.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + (e.className || '').toString().split(/\s+/)[0]) +
          ' ' + name + ' ' + dur.toFixed(2) + 's x' + iter);
      }
      // Round 8375: the same question for transitions. An animation guard can be green while every transition the app
      // declares still runs, because the two properties are killed in different places - the blanket reduce rule stops
      // transitions, and the animations that survive are the ones declared outside a no-preference block.
      const transitions = [];
      for (const e of document.querySelectorAll('body *')) {
        const cs = getComputedStyle(e);
        const prop = (cs.transitionProperty || '').trim();
        if (!prop || prop === 'none') continue;
        if (!rendered(e)) continue;
        const dur = Math.max.apply(null, (cs.transitionDuration || '0s').split(',').map(SECONDS));
        if (!(dur > 0.05)) continue;
        transitions.push((e.id ? '#' + e.id : e.tagName.toLowerCase() + '.' + (e.className || '').toString().split(/\s+/)[0]) +
          ' ' + prop + ' ' + dur.toFixed(2) + 's');
      }
      return {
        moving,
        transitions,
        root: document.documentElement.className,
        reduceMatches: !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      };
    };
  });

  // Negative control first: with the OS feature off, the collector must see motion. If it sees none, the reduced pass
  // below proves nothing at all.
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await p.waitForTimeout(200);
  const movingOff = await p.evaluate(() => window.__r8367Collect());
  console.log('  control (no-preference): ' + movingOff.moving.length + ' elements still animating, media matches=' + movingOff.reduceMatches);
  for (const m of movingOff.moving.slice(0, 6)) console.log('    MOVING ' + m);
  assert.ok(movingOff.moving.length > 0, 'with reduced motion off the collector found no animation at all, so it cannot measure the reduced case');
  console.log('  control transitions (no-preference): ' + movingOff.transitions.length + ' elements with a transition over 50ms');
  for (const t of movingOff.transitions.slice(0, 6)) console.log('    TRANSITION ' + t);
  assert.ok(movingOff.transitions.length > 0, 'with reduced motion off the collector found no transition at all, so it cannot measure the reduced case');

  // The measurement: the same document with the OS setting on.
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.waitForTimeout(400);
  const movingOn = await p.evaluate(() => window.__r8367Collect());
  console.log('  reduce: ' + movingOn.moving.length + ' elements still animating, media matches=' + movingOn.reduceMatches +
    ', root class="' + movingOn.root + '"');
  for (const m of movingOn.moving.slice(0, 15)) console.log('    STILL MOVING ' + m);
  assert.ok(movingOn.reduceMatches, 'the emulated media feature did not reach the page, so this pass would be a no-preference run');
  assert.deepStrictEqual(movingOn.moving, [],
    'with prefers-reduced-motion: reduce every rendered animation must be stopped, not only the ones someone remembered');
  console.log('  reduce transitions: ' + movingOn.transitions.length + ' elements with a transition over 50ms');
  for (const t of movingOn.transitions.slice(0, 15)) console.log('    STILL TRANSITIONING ' + t);
  assert.deepStrictEqual(movingOn.transitions, [],
    'with prefers-reduced-motion: reduce no rendered element may keep a transition over 50ms, or the person who asked for less motion still gets every one of them');

  console.log('PASS: with the OS reduced-motion setting on, no rendered element is still animating or still transitioning, ' +
    'and the same collector finds both when the setting is off');
});
