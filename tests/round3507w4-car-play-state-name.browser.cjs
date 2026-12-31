const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3507: car mode's play control only ever said "Play or pause", so a screen reader user had no way
// to know whether the video was running - the state lived in the glyph alone. It names the action it will
// take now, and it follows the video as it starts and stops.

await p.setViewportSize({ width: 844, height: 390 });
await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
await p.waitForTimeout(1800);

const label = () => p.evaluate(() => {
  const b = document.querySelector('#vpCar287 .car-play');
  return b ? (b.getAttribute('aria-label') || '') : null;
});

await p.evaluate(() => {
  const b = document.getElementById('carBtn287');
  b.scrollIntoView({ block: 'center', behavior: 'instant' });
  b.focus();
  b.click();
});
await p.waitForTimeout(600);
assert.ok(await p.evaluate(() => !!document.getElementById('vpCar287')), 'car mode did not open');

// It starts paused, so the control offers to play.
const idle = await label();
assert.ok(idle && !/or pause/i.test(idle), 'the stage still only says "Play or pause" while the video is stopped: ' + idle);

// Start it from the stage's own control and let the paint catch up.
await p.evaluate(() => document.querySelector('#vpCar287 .car-play').click());
await p.waitForTimeout(1100);
const playing = await label();
assert.notEqual(playing, idle, 'the play control says the same thing whether the video runs or not: ' + playing);
assert.match(playing, /pause/i, 'while the video runs the control does not offer to pause it: ' + playing);

// And back.
await p.evaluate(() => document.querySelector('#vpCar287 .car-play').click());
await p.waitForTimeout(1100);
const stopped = await label();
assert.equal(stopped, idle, 'the control does not go back to offering play after the video stops: ' + stopped);

assert.deepEqual(errors, []);
console.log('PASS: car mode\'s play control names the action it will take - "' + idle + '" when stopped, "' + playing + '" while running - instead of only "Play or pause".');
});
