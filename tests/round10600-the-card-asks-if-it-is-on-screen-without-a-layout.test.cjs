// Round 10600 (w15): the What's new card asked whether it was on screen by forcing a layout, hundreds of times a boot.
//
// The staggered announcements call wnewRender() on every registration - 325 to 332 times in a boot at 10,000 favourites,
// measured - and each call read ul.offsetParent, which forces the engine to lay the page out. The card sits inside the
// Help section, which is collapsed at boot, so every one of those reads was a full layout to answer a question the
// section's own collapsed class already answers. Measured: 840 ms across those calls, for a card that was never displayed.
//
// This is a source guard rather than a browser test, because the property is the ORDER of two reads inside one function
// and no page state can show it: the collapsed-class check has to come before the offsetParent read, so the common case
// returns without a layout.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');

const bundles = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.strictEqual(bundles.length, 1, 'expected one app-1 bundle, found ' + JSON.stringify(bundles));
const src = fs.readFileSync(path.join(root, bundles[0]), 'utf8');

const start = src.indexOf('function wnewRender()');
assert.ok(start >= 0, 'wnewRender() is not where this round left it - re-read the card before trusting this guard');
const body = src.slice(start, start + 4000);
const cls = body.indexOf('classList.contains("sec-collapsed")');
const off = body.indexOf('!ul.offsetParent');
assert.ok(cls >= 0, 'wnewRender does not look at the section\'s collapsed class at all, so every call still reads ul.offsetParent and forces a layout: ' + body.slice(0, 260));
assert.ok(off > cls, 'the offsetParent read still comes before the collapsed-class check, so a hidden card still forces a layout on every call: class at ' + cls + ', offsetParent at ' + off);

console.log('PASS round10600: wnewRender asks the section\'s collapsed class (' + cls + ') before it reads ul.offsetParent (' + off + ')');
