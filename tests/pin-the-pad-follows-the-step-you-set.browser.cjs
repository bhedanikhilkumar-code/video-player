// Run: node tests/pin-the-pad-follows-the-step-you-set.browser.cjs
// Round 13084 (lane 13): the gesture pad's two sentences carry the step lengths, and the app lets a person set them (the
// double-tap step and the sideways-swipe step). Nothing guarded the pair, and the two can drift apart without either
// being wrong on its own: a person sets a 60-second swipe, reads "60s" under the pad, and gets 30 - no error, nothing
// that looks broken. This pins the promise in both halves: the label follows the setting, and the gesture does what the
// label says. It fixes nothing; the behaviour is right on this tree.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  const NEAR = 4; // the mm:ss the pad shows is truncated, and the app keeps playing while a swipe is in flight
  const secs = (t) => { const m = /(\d+):(\d\d)/.exec(t); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  const TAP = 30, SWIPE = 60; // both away from the defaults (10 and 30), so a label that ignores the setting shows
  await play.trackPosition(p);
  await p.context().route('**/oembed**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ title: 'Pad Steps', author_name: 'Probe Channel' })
  }));
  await boot();
  await p.evaluate(([tap, swipe]) => {
    const k = 'vp-prefs.v1';
    const v = JSON.parse(localStorage.getItem(k) || '{}');
    v.speed = 1; v.seekStep = tap; v.swipeStep = swipe;
    localStorage.setItem(k, JSON.stringify(v));
  }, [TAP, SWIPE]);
  await boot();
  await fake.install(p);

  // Half one: the label. The pad must say the steps it was set to, not the defaults.
  const padText = await p.evaluate(() => {
    const pad = document.getElementById('gesturePad');
    return pad ? pad.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const saidTap = /Double-tap\s*-(\d+)s/.exec(padText);
  const saidSwipe = /Swipe left or right: (\d+)s/.exec(padText);
  assert.ok(saidTap, 'premise: the pad must say what a double-tap does, its text was "' + padText + '"');
  assert.ok(saidSwipe, 'premise: the pad must say what a sideways swipe does, its text was "' + padText + '"');
  assert.equal(Number(saidTap[1]), TAP, 'the pad must say the double-tap step it was set to (' + TAP + 's): it said "' + padText + '"');
  assert.equal(Number(saidSwipe[1]), SWIPE, 'the pad must say the swipe step it was set to (' + SWIPE + 's): it said "' + padText + '"');

  // Half two: the gesture. Both witnesses, the pad's own line and the command it sends the player.
  await play.playLink(p);
  const seeks = async () => (await fake.commands(p)).filter((c) => c.func === 'seekTo').map((c) => c.args[0]);
  const said = async () => p.evaluate(() => (document.getElementById('gpMsg') || {}).textContent || '');
  const gesture = async (run, re) => {
    const had = (await seeks()).length;
    await run();
    const line = await said();
    const m = re.exec(line);
    assert.ok(m, 'the pad must say what it did: it said "' + line + '"');
    assert.ok((await seeks()).length > had, 'the pad must ask the player for a seek: it said "' + line + '" and asked for none');
    const landed = secs(m[0]);
    await p.waitForTimeout(400);
    return landed;
  };

  // Get into the video with the pad's own forward taps, so the setting under test is the one moving it.
  let from = null;
  for (let i = 0; i < 8 && from === null; i++) {
    const landed = await gesture(() => play.padTap(p, '#gpRight'), /Forward (\d+) seconds, now at (\d+:\d\d)/);
    if (landed >= 35) from = landed;
  }
  assert.ok(from !== null, 'premise: the pad never got the video past 35s with its own forward taps');

  const afterTap = await gesture(() => play.padTap(p, '#gpLeft'), /Back (\d+) seconds, now at (\d+:\d\d)/);
  assert.ok(Math.abs(afterTap - (from - TAP)) <= NEAR,
    'a double-tap must move the step the pad is set to (' + TAP + 's): it went from ' + from + 's to ' + afterTap + 's');
  const afterSwipe = await gesture(() => play.padSwipe(p, 'left'), /Back (\d+) seconds, now at (\d+:\d\d)/);
  assert.ok(Math.abs(afterSwipe - Math.max(0, afterTap - SWIPE)) <= NEAR,
    'a sideways swipe must move the step the pad is set to (' + SWIPE + 's): it went from ' + afterTap + 's to ' + afterSwipe + 's');
  // Round 13596 (worker 8): this guard proved its promise and said nothing, so its only success signal was the exit code -
  // which cannot be told apart from a guard that never ran its assertions. The line names what was proved, not that it passed.
  console.log('PASS the pad moves the step its own label names: a ' + TAP + 's double-tap went ' + from + 's -> ' + afterTap +
    's, and a ' + SWIPE + 's sideways swipe went ' + afterTap + 's -> ' + afterSwipe + 's');
});
