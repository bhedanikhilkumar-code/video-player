// GUARD-BUDGET: 10 s - it reads the page's bundle as text and needs no browser.
// Run: node tests/roundNUM-dedupe-keeps-a-prototype-key-id.browser.cjs
// Round NUM (w2): a playlist's dedupe kept its seen-ids in a plain object, so a video whose id is an Object.prototype key
// ("constructor" is 11 characters, a legal video id) counted as already seen. Measured at 390x844 on the base: a playlist
// holding exactly two different videos, "constructor" and "abcdefghijk", lost the first and said "Duplicates removed: 1" on
// a list that had no duplicate; the same map shape in libToPlaylist dropped that video from the playlist it was saving.
// This guard reads the two maps out of the page's own bundle: on the base both are plain objects, after the fix both are
// created with no prototype, so a key the loop never wrote can never read as already seen.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
// Round 16935 (w4): the names come from the helper, as 9351 requires.
const pageSource = require('./page-source.cjs');
const named = pageSource.namedScripts(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f));
assert.ok(named.length, 'the page names its app-1 bundle: ' + JSON.stringify(pageSource.namedScripts(root).slice(0, 4)));
const bundle = fs.readFileSync(path.join(root, named[0]), 'utf8');

const dedupe = bundle.match(/var seen = ([^,]+), snap = pl\.items\.slice\(\), keep = \[\];/);
const saver = bundle.match(/var seenPlN = ([^,]+), items = \[\];/);
assert.ok(dedupe, 'the playlist dedupe still keeps a seen-map, so this guard is looking at the right code');
assert.ok(saver, 'Add to playlist still keeps a seen-map, so this guard is looking at the right code');
assert.match(dedupe[1], /Object\.create\(null\)/, 'the dedupe seen-map has no prototype, got ' + JSON.stringify(dedupe[1]));
assert.match(saver[1], /Object\.create\(null\)/, 'Add to playlist seen-map has no prototype, got ' + JSON.stringify(saver[1]));
console.log('PASS both playlist seen-maps are prototype-free, so an id like "constructor" is not read as already seen');
