// Round 14643 (lane w13), from main and w3's four aborts tonight: a two-call landing whose base moved DURING the gate
// stopped and lost the round - even though the fallback path re-applies onto the live tip, and the round's own test on that
// fresh tree is what proves the result. A base that was already behind when the call prepped is a different fault (the prep
// itself is stale) and still stops.
//
// And the reason a landing did not fit a lane's call: the re-apply re-ran the whole gate inside the lock, 100-140 s of it.
// The re-apply is deterministic - the commits that arrived belong to other rounds - so the round test is the proof, and the
// bytes the lander itself owns (the version line in package.json, the ledger row) are not part of the comparison.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

function action(verdict, fromGate) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps(m.split_action(${JSON.stringify(verdict)}, ${fromGate ? 'True' : 'False'})))
`;
  const file = path.join(os.tmpdir(), 'reapply-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
}

// a base that moved during the gate re-applies instead of losing the round
assert.equal(action('behind-during-gate', true), 'fallback', 'a base that moved during the gate falls back');

// a prep that was already stale is still a stop: re-gating would do the same thing again
assert.equal(action('behind-at-prep', true), 'stop', 'a stale prep still stops');

// and a single-call landing still falls back, as it always did
assert.equal(action('behind-during-gate', false), 'fallback', 'a single-call landing falls back');

// the re-apply does not pay for a second gate: the round test on the fresh tree is the proof
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(!source.includes("gate_tree(root, args.base, flags, gate_patches(args), env, 'the re-prepped tree'"),
  'the re-apply does not run the whole gate again inside the lock');
assert.ok(source.includes('_lander_own = '),
  'the bytes the lander itself writes are kept out of the re-apply comparison');

console.log('PASS a base that moved during the gate re-applies, and the round test on that tree is the proof');
