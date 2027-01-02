// Round 16403 (w11): the after-finishing rating card cannot say a star is pressed, and it no longer pretends it can.
// 16402 gave the card's five stars aria-pressed, set when the card was built from the rating the video already has. The
// card's own hook returns before showing it when vpRateOf(id) > 0, so it is only ever built for an unrated video: the
// build-time read could never find a rating. Measured on the base (app-1.698a6a3204): the card appears with
// ["false","false","false","false","false"], a tap on the fourth star writes {"dQw4w9WgXcQ":4} and the star flips to
// true in the same click that removes the card, and #rateRow then reads [false,false,false,true,false]. So the half that
// reads the store at build time is dead code, and this round replaces it with the plain state it always produced.
// The guard holds the card to that shape and the row's own paint to its 16233 rule, so neither drifts.
// GUARD-BUDGET: 10 s
// Run: node tests/round16403-the-card-says-nothing-is-pressed.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

const html = fs.readFileSync('index.html', 'utf8');
const names = [...new Set([...html.matchAll(/app-1\.[0-9a-f]{10}\.js/g)].map((m) => m[0]))];
assert.equal(names.length, 1, 'index.html names exactly one bundle: ' + JSON.stringify(names));
const b = fs.readFileSync(names[0], 'utf8');

const start = b.indexOf('rate-after-stars');
assert.ok(start > 0, 'the after-finishing card is in the bundle');
const clickAt = b.indexOf('addEventListener("click"', start);
assert.ok(clickAt > start, 'the card builds its stars before it wires them');
const builder = b.slice(start, clickAt);
assert.ok(!builder.includes('__vpRateMap9905'),
  'the card does not read the store while it builds its stars: its hook returns before showing it when the video already '
  + 'has a rating, so a build-time read can never find one and the state it produced was always "nothing pressed"');
assert.match(builder, /b\.setAttribute\("aria-pressed", "false"\)/,
  'each star says plainly that it is not pressed, which is what the card always showed');

const tapEnd = b.indexOf('rate-after-skip', clickAt);
assert.ok(tapEnd > clickAt, 'the card still carries its Not now chip');
const tap = b.slice(clickAt, tapEnd);
assert.ok(tap.includes('__vpRateMap9905') && tap.includes('setAttribute("aria-pressed"'),
  'the tap is what changes the rating, and it still re-sets all five stars from the store it wrote to');

const hook = b.slice(start, start + 20000);
assert.ok(hook.includes('if (vpRateOf(id) > 0) return;'),
  'the card is still shown only for a video with no rating - the reason the build-time read could not run');

assert.ok(html.includes('b.setAttribute("aria-pressed", k + 1 === r ? "true" : "false");'),
  'the info row beside the player still reports only the star the person chose (16233), which is where the pressed state '
  + 'is on screen');
console.log('round16403: the card says plainly that nothing is pressed, and the tap still re-sets it from the store');
