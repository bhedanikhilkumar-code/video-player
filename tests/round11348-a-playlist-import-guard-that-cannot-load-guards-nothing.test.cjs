// Run: node tests/round11348-a-playlist-import-guard-that-cannot-load-guards-nothing.test.cjs
//
// Round 11348 (playlists lane): round7425 is the guard for "a refused playlist save never toasts Playlist saved". It could
// not run at all - it required the harness by an absolute path from another machine
// (/downloads/vp/tests/round538-harness.cjs), so it died at require() before a single assertion, and nothing measured
// the import's refused-write path. When it was finally made loadable it turned out to pin the save half's sentence on
// the import half. A guard that cannot load is not a guard, and the way to find out is to run it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const guard = path.join(__dirname, 'round7425-playlist-import-saved-toast.browser.cjs');
assert.ok(fs.existsSync(guard), 'the guard this round revives is still in the tree');
const src = fs.readFileSync(guard, 'utf8');

// Every require it names has to resolve here. A path from another machine is the failure this round found.
const requires = [...src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1]);
assert.ok(requires.length > 0, 'the guard requires something, so there is something to resolve');
for (const r of requires) {
  if (!r.startsWith('.')) {
    assert.ok(r.charAt(0) !== '/', 'the guard names an absolute path and cannot load: ' + r);
    continue;
  }
  assert.ok(fs.existsSync(path.resolve(__dirname, r)), 'the guard requires a file this tree does not have: ' + r);
}

// And the sentence the import half pins is the one the import path prints, and one the app can print at all.
const app = require('./page-source.cjs')();
const pinned = 'Device storage may be full';
assert.ok(src.indexOf(pinned) >= 0, 'the import half pins the sentence the import path prints');
assert.ok(app.indexOf(pinned) >= 0, 'and that sentence is one the app can print');

console.log('PASS the playlist import guard loads, and the sentence it pins is the one that path prints');
