// Round 10905 (w15): the Let go of favourites card must not paint its rows at load.
//
// The card registers a paint hook for language changes and a renderLib wrapper for list changes; both used to run the
// full paint at load, so a closed card held one row per never-played favourite. This guard reads the bundle's own boot
// line for that card and refuses the full paint there.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const dir = path.resolve(__dirname, '..');
const bundles = fs.readdirSync(dir).filter((f) => /^app-1\..*\.js$/.test(f));
assert.strictEqual(bundles.length, 1, 'expected one app-1 bundle, found ' + JSON.stringify(bundles));
const src = fs.readFileSync(path.join(dir, bundles[0]), 'utf8');

const at = src.indexOf('var oldRL10=renderLib');
assert.ok(at > 0, 'the Let go of favourites card is gone from the bundle (no oldRL10 wrapper)');
// Round 10905 repair (w17): the block ends at the wrapper's own closing, not at a character count - round 16840
// added a comment inside this block and pushed paintHead() to 763 characters, so a 500-character window read the
// comment and called the card silent.
const bootEnd = src.indexOf('})();', at);
const boot = src.slice(at, bootEnd > at ? bootEnd + 5 : at + 500);

assert.ok(boot.indexOf('paintHead()') >= 0, 'the card no longer paints its head at load, so a closed card would have no title:\n' + boot);
assert.ok(boot.indexOf('push(paint);paint();') < 0, 'the card paints its full row list at load again:\n' + boot);
assert.ok(/push\(function\(\)\{paintHead\(\);if\(card\.open\)paint\(\);\}\)/.test(boot), 'the language hook no longer checks whether the card is open:\n' + boot);

console.log('PASS round10905: the card paints its head at load and its rows only when open');
