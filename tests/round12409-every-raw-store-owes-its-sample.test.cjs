// Round 12409 (worker 4), from main and w14: w14 added a raw store key (vp-pics-prepared.v1) and tests/round9461's backup round
// trip guard went red on main - hours later, when another lane happened to run it, because the landing gate never ran that guard.
// A round that adds a store owes the sample its own validator accepts, in the same commit, so the gate runs the check now.
//
// Round 12409 (worker 4), from main and w14: w14 added a raw store key (vp-pics-prepared.v1) and tests/round9461's backup round
// trip guard went red on main - hours later, when another lane happened to run it, because the landing gate never ran that guard.
// A round that adds a store owes the sample its own validator accepts, in the same commit, so the gate runs the check now.
//
// What this drives: the real scripts/check-raw-key-samples.cjs, the way the gate runs it. A tree whose stores all have a sample
// passes; a tree with a store no sample satisfies fails and names the store; the same tree passes once a sample fits. And the gate
// itself is asserted to run it, because a check nobody runs is the defect this round is about.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'check-raw-key-samples.cjs');
const run = (dir) => {
  const r = spawnSync('node', [script, dir], { encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
};

// One: the tree as it stands - every raw store has a sample its validator accepts.
const real = run(root);
assert.equal(real.code, 0, 'the tree passes the raw-store sample check: ' + real.out.trim());
assert.match(real.out, /every one has a sample its own validator accepts/, 'and says so: ' + real.out.trim());

// Two: a store nothing in the pool satisfies fails, and the failure names the store rather than a count.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rawsamples-'));
const page = (validator) => '<!doctype html><script>\nvar VP_RAW_KEYS = { "vp-probe.v1": ' + validator + ' };\n</script>\n';
fs.writeFileSync(path.join(dir, 'index.html'), page('/^zzz-[0-9]+$/'));
const missing = run(dir);
assert.equal(missing.code, 1, 'a store with no sample its validator accepts fails the gate: ' + missing.out.trim());
assert.match(missing.out, /vp-probe\.v1/, 'and names the store: ' + missing.out.trim());
assert.match(missing.out, /owe[s]? a sample/, 'and says what the round owes: ' + missing.out.trim());

// Three: the same store passes once its validator accepts something the pool carries - the check is about the sample, not the name.
fs.writeFileSync(path.join(dir, 'index.html'), page('/^[a-z0-9-]{1,12}$/'));
const covered = run(dir);
assert.equal(covered.code, 0, 'a store whose validator accepts a pool sample passes: ' + covered.out.trim());

// Four: the gate runs it. A check the gate does not run is how w14's key reached main unnoticed.
const gate = fs.readFileSync(path.join(root, 'scripts', 'prepush-check.sh'), 'utf8');
assert.match(gate, /check-raw-key-samples\.cjs/, 'the pre-push gate runs the raw-store sample check');
assert.match(gate, /every raw store owes a sample its validator accepts/,
  'and refuses a round that adds a store without one, in those words');

console.log('PASS every raw store owes a sample its own validator accepts, and the gate says so');
