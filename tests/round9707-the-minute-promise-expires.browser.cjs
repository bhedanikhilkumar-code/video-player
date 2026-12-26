/* Round 9707 (w2): the downloader promised a minute and then kept promising it.

   Looking a link up in the downloader panel, the status line says after six seconds: "Waking up the free server. This
   can take up to a minute, please wait." That is a promise with a deadline in it. The request it describes is allowed
   ninety seconds before it aborts, and the start is then retried up to three times with growing pauses, so the card
   can be waiting for four minutes - and until the ninety-second abort fires, the line still said "up to a minute".

   Measured with a request that never answers, the way a sleeping server behaves: at 7 s the line read the promise, at
   65 s it read the same promise, and only the abort at 95 s changed it. A person watching that line is told a minute
   has not passed when it has.

   The promise now expires at the minute it names: at sixty seconds the line becomes "Still waking the free server -
   this is taking longer than a minute.", which is true at that moment whether the request is still hanging or the card
   has started retrying. Both lines are cleared when the lookup finishes, succeeds or fails.

   What this test cannot see: whether the person reads the line at all, or how long the real server takes to wake. It
   drives a request that never answers, which is the slowest case the card has, and asks only that the sentence on
   screen stops claiming something the clock has contradicted. */
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  // A start request that never answers: the card is left waiting exactly as it is when the free server is asleep.
  await p.route('**/tasks', () => {});
  // The clock is installed after boot and before the click, so the card's own six-second and sixty-second timers are
  // under the test's control: the measurement is the same two reads at 7 s and at 63 s, without spending a minute of
  // every suite run waiting for them.
  await p.clock.install();
  await p.locator('#dlUrl').fill('https://example.com/video');
  await p.locator('#dlInfoBtn').click();
  const line = () => p.evaluate(() => document.getElementById('dlStatus').textContent.trim());
  await p.clock.runFor(7000);
  const early = await line();
  assert.match(early, /up to a minute/, 'the first line should still name the minute it hopes for, got: ' + early);
  await p.clock.runFor(56000);
  const late = await line();
  assert.ok(!/up to a minute/.test(late), 'at about 63 seconds the line still promises a minute: ' + late);
  assert.match(late, /taking longer than a minute/, 'the line after the minute should say the wait is longer, got: ' + late);
  assert.deepEqual(errors, []);
  console.log('PASS the downloader stops promising a minute once a minute has passed');
});
