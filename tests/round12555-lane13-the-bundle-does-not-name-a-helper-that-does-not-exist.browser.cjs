// Run with: node tests/round12555-lane13-the-bundle-does-not-name-a-helper-that-does-not-exist.browser.cjs
//
// Round 12555 (lane 13): the shipped bundle names no helper that is defined nowhere, and the history row uses the one that is.
//
// This is a source check rather than a page check, and that is the point: the defect that started it was a call to a name with
// no definition, which no bundle-level check can see because the bundle is one file and the call is syntactically fine. Tonight
// the same name reappeared in a comment and was read as the call coming back, so the name must not appear at all - in code or
// in prose - and the row that had it must use the map round 12510 built.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

const html = fs.readFileSync('index.html', 'utf8');
const named = [...html.matchAll(/src="(app-1\.[0-9a-f]+\.js)"/g)].map((m) => m[1]);
assert.equal(named.length, 1, 'index.html names exactly one app-1 bundle: ' + JSON.stringify(named));
const src = fs.readFileSync(named[0], 'utf8');

const dead = 'favRowById12486';
const hits = src.split(dead).length - 1;
assert.equal(hits, 0, 'the shipped bundle never writes ' + dead + ' - not in a call, not in a comment (' + hits + ' occurrences in ' + named[0] + ')');
assert.ok(src.includes('favRowById12510()[item.id]'), 'and the history row uses the map round 12510 built');
const defs = src.split('function favRowById12510(').length - 1;
assert.equal(defs, 1, 'which is defined exactly once (' + defs + ')');

console.log('PASS the bundle names no undefined helper and the history row uses the defined one.');
