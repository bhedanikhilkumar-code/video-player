// GUARD-BUDGET: 60 s
// Round 16326 (w13), from main: one release round that carries everything merged since the last published version.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const cache = (sw.match(/var CACHE = "([^"]+)";/) || [])[1] || '';
assert.match(cache, /^vp-shell-v\d+$/, 'the shell cache has a name: ' + JSON.stringify(cache));
assert.equal(cache, 'vp-shell-v38', 'the shell cache is recut for this release: ' + JSON.stringify(cache));
assert.ok(sw.includes('vp-shell-v37') === false, 'and the previous name is gone');
console.log('ok - the shell cache is recut to ' + cache);
