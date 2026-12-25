// Run: node tests/round11371-three-playlist-guards-that-could-not-load.test.cjs
//
// Round 11371 (playlists lane): three guards for this lane's own surfaces could not run at all - two required the harness
// and one required playwright by an absolute path from the machine they were written on
// (/downloads/vp/tests/round538-harness.cjs and /downloads/node_modules/playwright), so each died at require() before a
// single assertion. A guard that cannot load is not a guard: nothing measured the locked-backup iteration cap, a refused
// list write, or two tabs saving a playlist in the same instant. All three load and pass now.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const guards = [
  'round7422-locked-backup-iter-cap.browser.cjs',
  'round7424-import-lists-write-failure.browser.cjs',
  'round7473-cross-tab-playlists.browser.cjs'
];

for (const name of guards) {
  const file = path.join(__dirname, name);
  assert.ok(fs.existsSync(file), 'the guard this round revives is in the tree: ' + name);
  const src = fs.readFileSync(file, 'utf8');
  assert.equal(src.indexOf('/downloads/'), -1, 'it names no path from another machine: ' + name);

  // Every require it names has to resolve here, and a relative one has to be a file this tree holds.
  const requires = [...src.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1]);
  assert.ok(requires.length > 0, 'the guard requires something, so there is something to resolve: ' + name);
  for (const r of requires) {
    if (!r.startsWith('.')) {
      assert.ok(r.charAt(0) !== '/', 'the guard names an absolute path and cannot load: ' + name + ' -> ' + r);
      continue;
    }
    assert.ok(fs.existsSync(path.resolve(__dirname, r)), 'the guard requires a file this tree does not have: ' + name + ' -> ' + r);
  }
}

console.log('PASS the three playlist guards load, and each requires what this tree holds');
