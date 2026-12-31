// Run: node tests/pin-the-pad-keeps-the-four-promises-its-halves-make.browser.cjs
// Round 13070 (lane 13): the gesture pad says four things about what it will do - "Double-tap -10s", "Double-tap +10s",
// "Swipe up or down: volume", "Swipe left or right: 30s" - and no guard asserted any of them. They are true on this
// tree, so this pins them rather than fixes them: it goes red when the arithmetic moves.
//
// The clock this guard trusts is the pad's own line. After a skip the pad says "Back 10 seconds, now at 0:40." and the
// player is told to seek to that same time; both have to agree. The app's media-session hook was tried first and is not
// a clock - it reported 2.5s while the pad was skipping from 41s - so nothing here reads it.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const fake = require('./fake-player-iframe.cjs');
  const play = require('./play-link.cjs');
  const NEAR = 4; // the mm:ss the pad shows is truncated, and the app keeps playing while a swipe is in flight
  const secs = (t) => { const m = /(\d+):(\d\d)/.exec(t); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
  await play.trackPosition(p);
  await p.context().route('**/oembed**', (r) => r.fulfill({
    status: 200,
    contentType: 'application/json',
    headers: { 'access-control-allow-origin': '*' },
    body: JSON.stringify({ title: 'Pad Promises', author_name: 'Probe Channel' })
  }));
  await boot();
  await fake.install(p);

  // Premise: the pad is on the page and says all four sentences. The steps are read out of those sentences and become
  // the numbers the gestures are held to, so this guard pins what the pad promises rather than the words it uses to
  // promise it: rewording the pad keeps it green, changing what it does while the words stay put turns it red.
  const padText = await p.evaluate(() => {
    const pad = document.getElementById('gesturePad');
    return pad ? pad.textContent.replace(/\s+/g, ' ').trim() : '';
  });
  const tapStep = /Double-tap\s*-(\d+)s/.exec(padText);
  const swipeStep = /Swipe left or right: (\d+)s/.exec(padText);
  assert.ok(tapStep, 'premise: the pad must say what a double-tap does, its text was "' + padText + '"');
  assert.ok(swipeStep, 'premise: the pad must say what a sideways swipe does, its text was "' + padText + '"');
  assert.match(padText, /Double-tap\s*\+\d+s/, 'premise: the pad must say what the right half does, its text was "' + padText + '"');
  assert.match(padText, /Swipe up or down: volume/, 'premise: the pad must say what a vertical swipe does, its text was "' + padText + '"');
  const TAP = Number(tapStep[1]);
  const SWIPE = Number(swipeStep[1]);
  await play.playLink(p);

  const seeks = async () => (await fake.commands(p)).filter((c) => c.func === 'seekTo').map((c) => c.args[0]);
  const vols = async () => (await fake.commands(p)).filter((c) => c.func === 'setVolume').map((c) => c.args[0]);
  const said = async () => p.evaluate(() => (document.getElementById('gpMsg') || {}).textContent || '');

  // One gesture, and both witnesses: the time the pad says it landed on, and the time it told the player to go to.
  const gesture = async (run, re) => {
    const had = (await seeks()).length;
    await run();
    const line = await said();
    const m = re.exec(line);
    assert.ok(m, 'the pad must say what it did: it said "' + line + '"');
    const told = (await seeks()).slice(had);
    assert.ok(told.length >= 1, 'the pad must ask the player for a seek: it said "' + line + '" and asked for none');
    await p.waitForTimeout(400);
    return secs(m[0]);
  };

  // Get the app's clock into the video before measuring a skip that goes back - with the pad's own forward taps, not by
  // teleporting the player. A player that jumps without a seek leaves the app holding two ideas of the time, and the
  // guard would then be measuring that instead of the pad.
  let t1 = null;
  for (let attempt = 0; attempt < 8 && t1 === null; attempt++) {
    const landed = await gesture(() => play.padTap(p, '#gpRight'), /Forward (\d+) seconds, now at (\d+:\d\d)/);
    if (landed >= 35) t1 = landed;
    await p.waitForTimeout(400);
  }
  assert.ok(t1 !== null, 'premise: the pad never got the video past 35s with its own forward taps, so a skip back would be measured against the start of the video');

  const t2 = await gesture(() => play.padTap(p, '#gpLeft'), /Back (\d+) seconds, now at (\d+:\d\d)/);
  assert.ok(Math.abs(t2 - (t1 - TAP)) <= NEAR, 'a double-tap on the left half must go back the ' + TAP + 's the pad promises: it went from ' + t1 + 's to ' + t2 + 's');
  const t3 = await gesture(() => play.padTap(p, '#gpRight'), /Forward (\d+) seconds, now at (\d+:\d\d)/);
  assert.ok(Math.abs(t3 - (t2 + TAP)) <= NEAR, 'a double-tap on the right half must go forward the ' + TAP + 's the pad promises: it went from ' + t2 + 's to ' + t3 + 's');
  // A swipe is five dispatched events and a slow page makes that seconds of real time - measured at 4.1 s for one
  // swipe, during which the video played on. The swipe has to be measured against the app's own clock read the moment
  // before the gesture, not against the line the previous gesture left behind: the app seeks from the time it holds,
  // and on that run the clock read 50.5 s, the pad said "now at 0:22" and the player was told 22.5 - the pad was right
  // and the comparison was 3 s of playback out. Measured on a page whose main thread is busy; a faster box hides it.
  const clock = async () => ((await play.position(p)) || {}).pos;
  const t4from = await clock();
  assert.ok(typeof t4from === 'number', 'premise: the app\'s own clock must be readable before a swipe, it read ' + t4from);
  const t4 = await gesture(() => play.padSwipe(p, 'left'), /Back (\d+) seconds, now at (\d+:\d\d)/);
  assert.ok(Math.abs(t4 - Math.max(0, t4from - SWIPE)) <= NEAR, 'a swipe left must go back the ' + SWIPE + 's the pad promises: it went from ' + t4from + 's to ' + t4 + 's');
  const dur = (await play.position(p) || {}).dur || 60;
  const t5from = await clock();
  const t5 = await gesture(() => play.padSwipe(p, 'right'), /Forward (\d+) seconds, now at (\d+:\d\d)/);
  assert.ok(Math.abs(t5 - Math.min(t5from + SWIPE, dur)) <= NEAR, 'a swipe right must go forward the ' + SWIPE + 's the pad promises, or to the end: it went from ' + t5from + 's to ' + t5 + 's of ' + dur + 's');

  // The volume half: up is louder, down is quieter, and the same swipe back lands where it started.
  const v0 = (await vols()).slice(-1)[0];
  await play.padSwipe(p, 'up');
  const vUp = (await vols()).slice(-1)[0];
  assert.ok(vUp > v0, '"Swipe up" must raise the volume: it was ' + v0 + ' and became ' + vUp);
  await play.padSwipe(p, 'down');
  const vDown = (await vols()).slice(-1)[0];
  assert.ok(vDown < vUp, '"Swipe down" must lower the volume: it was ' + vUp + ' and became ' + vDown);
  // A swipe that reached the top of the rail has nothing left to give back, so the pair only has to land where it
  // started when the upward swipe did not clamp.
  if (vUp < 100) {
    assert.equal(vDown, v0, 'a swipe up and the same swipe back down must land where they started: ' + v0 + ' -> ' + vUp + ' -> ' + vDown);
  } else {
    assert.ok(vDown < vUp, 'a swipe down from the top must lower the volume: ' + vUp + ' -> ' + vDown);
  }
  // Round 13596 (worker 8): the same silence as its sibling - a green run printed nothing, so a reader could not tell a
  // proved promise from a guard that never asserted. This line names all four promises and the numbers behind them.
  console.log('PASS the pad keeps its four promises: double-tap back ' + t1 + 's -> ' + t2 + 's and forward ' + t2 + 's -> ' + t3 +
    's for a ' + TAP + 's step, swipes ' + t3 + 's -> ' + t4 + 's -> ' + t5 + 's for a ' + SWIPE + 's step, and volume ' + v0 + ' -> ' + vUp + ' -> ' + vDown);
});
