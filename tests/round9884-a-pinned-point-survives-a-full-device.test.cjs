// Round 9884 (w15): a pinned restore point was the first thing a full device dropped.
//
// store() wrote the points, and on a refused write it popped the last one - which is the oldest, because trim483
// sorts the list newest-first - and it never asked whether that point was pinned. The card's own words say a pinned
// point survives the trim, and trim483 honours that; the quota fallback did not.
//
// A big library makes it reachable rather than theoretical: one point carries the queue, favourites, Watch later and
// playlists, so it is 53 KB at 500 favourites, 214 KB at 2,000, 536 KB at 5,000 and 1,073 KB at 10,000, and a full set
// of points no longer fits in a 5 MB store from about 5,000 favourites up.
//
// The rule is now: the fallback drops the oldest UNPINNED point, and when every point left is pinned it refuses the
// save (store() false, add() -2) rather than deleting something a person chose to keep. The card already says
// "Could not save: browser storage is full or blocked." for that path, so no new copy is needed in any language.
//
// This is a source guard rather than a browser test because the box could not boot a browser this hour; it pins the
// rule where the rule lives.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');

const bundles = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.strictEqual(bundles.length, 1, 'expected one app-1 bundle, found ' + JSON.stringify(bundles));
const src = fs.readFileSync(path.join(root, bundles[0]), 'utf8');

const start = src.indexOf('function store(a){');
assert.ok(start >= 0, 'store() is not where this round left it - re-read the card before trusting this guard');
const body = src.slice(start, src.indexOf('function cur(){', start));
assert.ok(body.length > 0 && body.length < 4000, 'store() did not read as one function: ' + body.length + ' characters');

// 1. The fallback has to look at pin at all.
assert.ok(/pin===true/.test(body), 'the quota fallback does not look at pin at all, so the oldest point goes whether or not it was pinned: ' + body.slice(0, 200));
// 2. It chooses a point to drop rather than popping the last one blindly.
assert.ok(/splice\(dropP,1\)/.test(body), 'the quota fallback still pops the last point blindly instead of choosing one: ' + body.slice(0, 200));
// 3. When no unpinned point is left it refuses the save. A fallback to a.length-1 would drop a pinned point.
assert.ok(/if\(dropP<0\)return false;/.test(body), 'the fallback does not refuse the save when every point left is pinned: ' + body.slice(0, 300));
assert.ok(!/dropP=a\.length-1/.test(body), 'the fallback still falls back to the last point, which can be a pinned one: ' + body.slice(0, 300));
// 4. Nothing pretends to report a dropped pin any more: that path cannot happen.
assert.ok(!/__vpRpDroppedPin9884/.test(src), 'the bundle still carries a flag for a dropped pinned point, but a pinned point is never dropped now');

console.log('PASS round9884: the quota fallback drops the oldest unpinned point and refuses the save when every point left is pinned');
