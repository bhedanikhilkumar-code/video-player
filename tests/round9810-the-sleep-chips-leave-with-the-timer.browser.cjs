// Round 9810 (timers lane): the sleep card's "+10 min" and "-10 min" chips belong to a timer that is running.
// When the sleep timer fires, checkSleep sets sleepEnd = 0 and writes the finished sentence straight into the
// label, so the repaint that hides those two chips (sleepRender) never runs for that state. The card then reads
// "Sleep timer finished - paused. Press Play to continue." with the Off chip lit and still shows "+10 min" and
// "-10 min" beside it, and both handlers open with "if (!sleepEnd) return;" - so each press does nothing and says
// nothing. A visible control for a timer that is off.
// What is measured: both chips are visible while the timer counts (the control, so a guard that hides them for
// good fails), and the moment it fires they are gone (the fix). Visibility is checkVisibility with opacity and CSS
// checked, plus a rect, not the hidden attribute alone.
// The card lives inside #controls, which the app hides while no YouTube video is loaded, so the video is loaded
// through the harness's fake player - otherwise every reading here would be of a card no one can see.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9810-the-sleep-chips-leave-with-the-timer.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');
const fake = require('./fake-player-iframe.cjs');

run(async ({ p, boot }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const state = () => p.evaluate(() => {
    const vis = (id) => {
      const el = document.getElementById(id);
      if (!el) return null;
      const shown = el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : !el.hidden;
      const r = el.getBoundingClientRect();
      return { shown: !!shown, w: Math.round(r.width), h: Math.round(r.height) };
    };
    return {
      label: document.getElementById('sleepLabel').textContent,
      extend: vis('sleepExtend'),
      shrink: vis('sleepShrink'),
      more: vis('sleepMore'),
      store: localStorage.getItem('vp-sleep-end.v1'),
      controlsShown: !document.getElementById('controls').hidden,
    };
  });
  const loadVideo = async () => {
    await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await p.click('#loadBtn');
    await p.waitForFunction(() => !document.getElementById('controls').hidden, null, { timeout: 30000 });
    await p.waitForTimeout(1500);
  };

  await fake.install(p);
  await boot();
  // a timer that fires in about half a minute, armed the way a reload restores one
  await p.evaluate(() => localStorage.setItem('vp-sleep-end.v1', String(Date.now() + 40000)));
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });
  await loadVideo();

  const counting = await state();
  assert.equal(counting.controlsShown, true, 'the sleep card is on screen with a video loaded (' + JSON.stringify(counting) + ')');
  assert.match(counting.label, /^Pauses in /, 'the restored timer is counting down (' + JSON.stringify(counting) + ')');
  assert.equal(counting.extend.shown, true, 'while a timer runs, +10 min is there to press (' + JSON.stringify(counting.extend) + ')');
  assert.equal(counting.shrink.shown, true, 'while a timer runs, -10 min is there to press (' + JSON.stringify(counting.shrink) + ')');

  await p.waitForFunction(() => /finished/i.test(document.getElementById('sleepLabel').textContent), null, { timeout: 60000 });
  await p.waitForTimeout(500);
  const fired = await state();
  assert.equal(fired.store, null, 'the timer cleared itself (' + JSON.stringify(fired) + ')');
  assert.match(fired.label, /finished/i, 'the card says the timer finished');
  assert.equal(fired.more.shown, true, 'the ten-more-minutes chip is offered after the timer fires');
  assert.equal(fired.extend.shown, false, 'the +10 min chip left with the timer it belongs to (' + JSON.stringify(fired.extend) + ')');
  assert.equal(fired.shrink.shown, false, 'the -10 min chip left with the timer it belongs to (' + JSON.stringify(fired.shrink) + ')');
  console.log('PASS the sleep card keeps its +10/-10 chips only while a timer is running');
});
