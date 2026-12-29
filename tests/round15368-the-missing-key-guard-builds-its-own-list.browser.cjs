// GUARD-BUDGET: 10 s - it reads the served bundle and the page source; it starts no browser.
// Run: node tests/round15368-the-missing-key-guard-builds-its-own-list.browser.cjs
// Round 15368 (w16): which translation keys are missing a language. The guard read its key list from /tmp/tkeys6096.json, a
// scratch file that no longer exists anywhere - so it threw before asserting anything and has been dead since. It now
// builds the list from the bundle index.html serves, so it needs no scratch file and cannot go stale with one.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const name = (html.match(/app-1\.[0-9a-f]+\.js/) || [])[0];
assert.ok(name, 'index.html names the bundle it serves, found none');

const src = fs.readFileSync(path.join(root, name), 'utf8');
const blocks = src.match(/Object\.assign\(TR_MSG,\s*\{[\s\S]*?\n  \}\);/g) || [];
assert.ok(blocks.length > 100, 'the bundle carries the translation blocks, found ' + blocks.length);

const entries = [];
for (const block of blocks) {
  for (const m of block.matchAll(/^\s*"((?:[^"\\]|\\.)*)":\s*\[\s*"((?:[^"\\]|\\.)*)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*\]/gm)) {
    entries.push({ key: m[1], hi: m[2], gu: m[3] });
  }
}
assert.ok(entries.length > 1000, 'every translation block lists its keys, found ' + entries.length);

const missing = entries.filter((e) => !e.hi.trim() || !e.gu.trim());
assert.equal(missing.length, 0, 'every key carries both languages, missing: ' + JSON.stringify(missing.slice(0, 5)));

console.log('PASS round15368: ' + entries.length + ' translation keys in ' + blocks.length + ' blocks, every one carrying both languages');
