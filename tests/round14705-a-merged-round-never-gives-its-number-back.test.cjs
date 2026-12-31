// Round 14705 (lane w13), from main and w12's 14679: when the release step found the tag published and the workflow
// dispatched but no Release object yet, the landing stopped - and stop() gives the round number back. The merge and the tag
// were already on origin, so a landed round's number went back into the pool for another lane to take, and the ledger got
// two rounds on one number.
//
// The number is given back only when the landing did NOT merge. stop() is driven directly here, with the merge flag set and
// clear, because that flag is the whole difference.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function gaveBack(merged) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
called = []
m.release_allocated_version = lambda reason='': called.append(reason)
m.restore_stack_tree = lambda: ''
m._PHASE['merged'] = ${merged ? 'True' : 'False'}
try:
    m.stop(7, 'the tag is published and the workflow was dispatched, but no Release for it exists yet')
except SystemExit:
    pass
print(json.dumps(called))
`;
  const file = path.join(os.tmpdir(), 'unclaim-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  try {
    return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
  } finally {
    fs.rmSync(file, { force: true });
  }
}

// merged, then something after the merge failed: the number stays claimed
assert.deepEqual(gaveBack(true), [],
  'a round that already merged does not give its number back');

// never merged: the number goes back, as it always did
assert.equal(gaveBack(false).length, 1,
  'a round that did not merge still gives its number back');

console.log('PASS a merged round never gives its number back');
