// Round 9979 (w18), static half: three more chips whose undo this round repaired must not go back to assigning the
// queue snapshot. Cheap source read; the behavioural guard proves what the repaired undo does.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..');
const bundle = fs.readdirSync(root).filter((f) => /^app-1\.[0-9a-f]{10}\.js$/.test(f))[0];
assert.ok(bundle, 'the page has one app-1 bundle');
const src = fs.readFileSync(path.join(root, bundle), 'utf8');
for (const id of ['histQueueBtn', 'laterOldBtn', 'histYestBtn']) {
  const i = src.indexOf('$("' + id + '")');
  assert.ok(i > 0, 'the chip is still wired: ' + id);
  const after = src.slice(i, i + 3000);
  assert.ok(after.indexOf('toastUndo(') > 0, 'and it still offers its Undo: ' + id);
  assert.equal(after.indexOf('lib.queue = snap'), -1, 'the undo behind ' + id + ' puts back the rows it added');
}
console.log('PASS three more bulk queue undos put back what they added');
