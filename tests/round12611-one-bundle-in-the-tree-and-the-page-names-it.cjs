// Round 12611 (w16): main carried two app-1 bundles - app-1.3ad391b318.js, which index.html names, and
// app-1.d589db6197.js, which nothing names. A bundle nothing names is dead weight the page never loads, and it stops
// every lane's relink: "the tree carries 1 bundle(s) index.html does not name". The landing that left it (12610) added the
// new bundle and rewrote index.html and the manifest, but its file list had no delete, so the old one stayed.
//
// This is the guard: exactly one app-1 bundle in the tree, and index.html names it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));

const page = fs.readFileSync('index.html', 'utf8');
const named = [...page.matchAll(/app-1\.[0-9a-f]{10}\.js/g)].map((m) => m[0]);
const unique = [...new Set(named)];
const inTree = fs.readdirSync('.').filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f));

console.log('named by the page: ' + JSON.stringify(unique));
console.log('in the tree: ' + JSON.stringify(inTree));
assert.equal(unique.length, 1, 'the page names exactly one app-1 bundle (' + JSON.stringify(unique) + ')');
assert.equal(inTree.length, 1, 'the tree carries exactly one app-1 bundle (' + JSON.stringify(inTree) + ')');
assert.equal(inTree[0], unique[0], 'and it is the one the page names (' + inTree[0] + ' vs ' + unique[0] + ')');
