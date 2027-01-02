// Round 10903 (w15): removing one favourite at 10,000 cost about 100 million comparisons.
//
// binTrack() runs after every successful library save. For each entry in the two lists it called findIn four times, and
// findIn is a linear scan - so one removal from a 10,000-favourite library walked 10,000 entries and scanned 10,000 ids
// for each: about two seconds of a person's tap (measured 2,124 ms press to paint, 447 ms of it inside findIn alone and
// 489 ms in the walk's own callback). The four questions are answered from four id sets now, built in one pass each.
//
// This is a source guard because the property is a shape - no linear scan inside the per-entry walk - and no page state
// shows it. The behaviour it must not change is guarded by the browser test beside it.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');

const bundles = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]+\.js$/.test(f));
assert.strictEqual(bundles.length, 1, 'expected one app-1 bundle, found ' + JSON.stringify(bundles));
const src = fs.readFileSync(path.join(root, bundles[0]), 'utf8');

const start = src.indexOf('function binTrack()');
assert.ok(start >= 0, 'binTrack() is not where this round left it - re-read the bin before trusting this guard');
const body = src.slice(start, start + 3000);

assert.ok(/nowIds10003/.test(body), 'binTrack does not build an id set at all, so every entry still costs a linear scan: ' + body.slice(0, 240));
assert.ok(!/findIn\(now\[/.test(body), 'the per-entry walk still calls findIn on the lists, which is the quadratic this round removed: ' + body.slice(0, 300));
assert.ok(/nowIds10003\[k\]\[x\.id\]/.test(body), 'the walk does not ask the set whether the entry is still in its list: ' + body.slice(0, 300));

console.log('PASS round10903: binTrack answers its four questions from id sets, and the per-entry walk no longer scans a list');
