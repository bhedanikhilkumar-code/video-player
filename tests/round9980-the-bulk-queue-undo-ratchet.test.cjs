// Round 9980 (w18), static half: a ratchet on the bulk queue undos that still write the queue snapshot back. This
// round repaired five of them (Queue favourites, the search add-all-hits chip and three card-level add-all chips); the
// number left must not go up, and each future round that repairs one lowers it.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f))[0];
assert.ok(bundle, 'the page has one app-1 bundle');
const src = fs.readFileSync(path.join(root, bundle), 'utf8');
const left = (src.match(/function \(\) \{ lib\.queue = snap; qPos = sp; saveLib\(\); renderLib\(\); \}, T\("Queue restored"\)\);/g) || []).length;
assert.ok(left <= 7, 'bulk queue undos that still write the snapshot back: ' + left + ' (this round brought it to 7)');
const i = src.indexOf('$("favQueueBtn")');
assert.ok(i > 0, 'the favourites chip is still wired');
assert.equal(src.slice(i, i + 3000).indexOf('lib.queue = snap'), -1, 'and its undo puts back the rows it added');
console.log('PASS the bulk queue undo ratchet holds at ' + left);
