// Round 14643 (lane w13), from w3's five, w24's three and w17's two aborts tonight: a two-call landing whose base moved
// DURING the gate stopped, and the round was lost - even though the fallback path re-applies onto the live tip and gates that
// tree, which is exactly the proof the stop was waiting for. A base that was already behind when the call prepped is a
// different fault (the prep itself is stale) and still stops.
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

// a base that moved during the gate re-applies and gates the live tip instead of losing the round
assert.equal(action('behind-during-gate', true), 'fallback', 'a base that moved during the gate falls back');

// a prep that was already stale is still a stop: re-gating would do the same thing again
assert.equal(action('behind-at-prep', true), 'stop', 'a stale prep still stops');

// and a single-call landing still falls back, as it always did
assert.equal(action('behind-during-gate', false), 'fallback', 'a single-call landing falls back');

console.log('PASS a base that moved during the gate re-applies instead of refusing the round');
