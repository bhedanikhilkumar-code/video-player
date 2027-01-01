// Run: node tests/round16718-the-remove-note-is-registered-once.test.cjs
// Round 16718 (w2): the queue's "Nothing to remove - every row is picked, playing or locked." sentence was registered
// TWICE in the same TR_MSG block of the shipped bundle - the same key, the same Hindi and Gujarati pair, one line after
// the other. The words on screen were right, so nothing failed, but a table with the same key twice is a table whose next
// edit lands on whichever copy the object keeps, and the other copy stays behind looking authoritative.
// The guard reads the shipped bundle and counts the entry: 2 before this round, 1 after.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
// Round 16935 (w4): the raw page comes through the helper, as 9351 requires.
const html = require('./page-source.cjs').raw(root);
const bundles = [...new Set(html.match(/app-\d+\.[0-9a-f]{10}\.js/g) || [])];
assert.ok(bundles.length >= 1, 'the page names at least one shipped bundle');

const KEY = 'Nothing to remove - every row is picked, playing or locked.';
const entry = new RegExp('^\\s*[\'"]' + KEY.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\'"]\\s*:', 'gm');
let total = 0;
const where = [];
for (const b of bundles) {
  const src = fs.readFileSync(path.join(root, b), 'utf8');
  const hits = (src.match(entry) || []).length;
  if (hits) where.push(b + ' x' + hits);
  total += hits;
}
assert.equal(total, 1, 'the remove note is registered once in the shipped bundle, got ' + total + ' (' + where.join(', ') + ')');
console.log('PASS the remove note is registered once in the shipped bundle (' + where.join(', ') + ')');
