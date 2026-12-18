// The replace-the-queue family (round PENDING): fourteen undos that put a previous queue back now keep anything queued since,
// appended at the end. This is a count pin: fourteen captures, fourteen filtering undos, and the helper still writing the
// queue order as it placed it. No guard drives a replace path - the lane note says so.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const bundle = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f)).sort();
assert.equal(bundle.length, 1, 'exactly one app bundle names itself: ' + JSON.stringify(bundle));
const src = fs.readFileSync(path.join(root, bundle[0]), 'utf8');
const captures = (src.match(/var repl12414\d+ = vpAddedSince12414\(/g) || []).length;
const undos = (src.match(/vpReplaceUndo12414\(snap\w*, sp\w*, sa\w*, repl12414\d+\)/g) || []).length;
assert.equal(captures, 14, 'fourteen replace sites record what they put in: ' + captures);
assert.equal(undos, 14, 'fourteen replace undos append what was queued since: ' + undos);
assert.match(src, /function vpReplaceUndo12414\(snapshot, sp, sa, added\)/, 'the helper is still there');
console.log('replace undos that keep what was queued since: ' + undos + ' sites');
