// Round 9978 (w18), static half: the three "add every matching row" chips whose undo this round repaired must not go
// back to assigning the queue snapshot. A source read of a second or two, so the landing can prove the shape without
// driving three browsers, while the behavioural guard proves what the undo does with a row another tab removed.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f))[0];
assert.ok(bundle, 'the page has one app-1 bundle');
const src = fs.readFileSync(path.join(root, bundle), 'utf8');
const MSGS = ['No Watch later videos rated 4 or 5 stars to add.', 'No unwatched favourites to add to the queue.', 'No favourites rated 4 or 5 stars to add.'];
for (const m of MSGS) {
  const i = src.indexOf(m);
  assert.ok(i > 0, 'the chip still says why it has nothing to add: ' + m);
  const after = src.slice(i, i + 2500);
  assert.ok(after.indexOf('toastUndo(') > 0, 'and it still offers its Undo: ' + m);
  assert.equal(after.indexOf('lib.queue = snap'), -1,
    'the undo for "' + m + '" puts back the rows it added instead of writing the queue snapshot back');
}
console.log('PASS no bulk queue undo writes the snapshot back (' + MSGS.length + ' chips)');
