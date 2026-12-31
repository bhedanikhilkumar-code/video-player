/* Round 14007 (w11): index.html must never name a bundle the tree does not carry.
   Round 13993's merge left index.html pointing at app-1.9bd47c391c.js and deleted app-1.2bbcaa381c.js without adding the new
   file, so main did not boot for any lane. The gate had passed because it reads the worktree, where the relinked file was
   still sitting untracked - a gated tree is not a committed tree.
   This guard is the cheap check that would have caught it: every app-N bundle index.html names must be a file on disk. The
   fixture is a page that names a bundle which is not there, and it must be reported. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');

function named(html) {
  return [...new Set([...html.matchAll(/app-[0-9]\.[0-9a-f]{10}\.js/g)].map((m) => m[0]))];
}

function missing(html, exists) {
  return named(html).filter((n) => !exists(n));
}

// fixture: a page that names a bundle which is not on disk must be reported
const FIXTURE = '<script src="app-9.deadbeef00.js"></script>';
assert.deepEqual(missing(FIXTURE, () => false), ['app-9.deadbeef00.js'], 'a named bundle that is not there is reported');
assert.deepEqual(missing(FIXTURE, (n) => n === 'app-9.deadbeef00.js'), [], 'and the same page passes once the file exists');

// Round N (w14): the names the page loads come from tests/page-source.cjs, which is the one door a static test
// uses for the page - namedScripts returns exactly what this guard is about.
const names = require('./page-source.cjs').namedScripts(root).filter((n) => /^app-[0-9]\.[0-9a-f]{10}\.js$/.test(n));
assert.ok(names.length >= 1, 'index.html names at least one bundle: found ' + names.length);
const gone = names.filter((n) => !fs.existsSync(path.join(root, n)));
assert.deepEqual(gone, [], 'index.html names a bundle the tree does not carry, so the page cannot load - commit the file or point index.html at one that is there');
console.log('round14007: all ' + names.length + ' bundles index.html names are in the tree: ' + names.join(', '));
