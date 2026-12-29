// Round 8577 (worker 4, from main and w14). A guard that never finished was printed as RED, in the summary and in the progress
// line, so a lane reading the sweep could not tell a guard that failed from one the box killed at the wall. Round 9692 was
// exactly that: code 124 at 30.13s against the sweep's 30s wall, passing alone in 3.4s at the same commit, and lanes spent
// hours routing around a gate that had not failed. The sweep's width was a constant 4 with a nightly call of 6, on a box with
// one CPU where this harness's own header records four browsers at once taking boot from 2.9 s to 31-32 s.
//
// Both halves are pinned here against a real sweep of a temp tree: a guard killed at the wall is counted apart from a red and
// does not fail the run, a guard whose assertion fails is still red and still does, and the width comes from the CPU count.
// The harness prints the box before it measures anything, so a time from a loaded run cannot be read as the guard's.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep8577-'));
fs.mkdirSync(path.join(tmp, 'tests'));
fs.writeFileSync(path.join(tmp, 'tests', 'sleepy.test.cjs'), 'setTimeout(function(){}, 60000);\n');
fs.writeFileSync(path.join(tmp, 'tests', 'broken.test.cjs'),
  "const assert = require('node:assert/strict');\nassert.equal(1, 2, 'this guard fails');\n");

function sweep(...args) {
  const r = spawnSync('python3', ['scripts/sweep-guards.py', '--root', tmp, '--no-browser', ...args],
    { cwd: root, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

// The wall is not a verdict: counted apart, named as the box's, and not a failure of the run.
const wall = sweep('--only', 'sleepy', '--timeout', '1');
assert.match(wall.out, /\[1\/1\] TIME tests\/sleepy\.test\.cjs/, 'the progress line says TIME, not RED: ' + JSON.stringify(wall.out));
assert.match(wall.out, /0 RED, 1 did not finish in 1s/, 'the count line separates the wall from the reds: ' + JSON.stringify(wall.out));
assert.match(wall.out, /TIMEOUT tests\/sleepy\.test\.cjs was still running at \d+s against the 1s wall, with \d+ job\(s\) on \d+ CPU\(s\)/,
  'the timeout line names the wall and the box: ' + JSON.stringify(wall.out));
assert.match(wall.out, /it did not finish, so it is not red and it is not passing/, 'and says what it is not: ' + JSON.stringify(wall.out));
// Round 13624 (w9-notes): round 13316 gave the sweep three outcomes, so a run whose only casualty was the wall exits 2 -
// did-not-finish - rather than 0. The guard's own point is unchanged: the wall is not a failure of the run, and a red is.
assert.equal(wall.code, 2, 'a run whose only casualty was the wall is did-not-finish (2), not a failure (1) and not a pass (0)');

// The other direction, so this is not a guard that would pass if every red were relabelled a timeout.
const broken = sweep('--only', 'broken', '--timeout', '30');
assert.match(broken.out, /1 RED, 0 did not finish in 30s/, 'a failing assertion is still counted red: ' + JSON.stringify(broken.out));
assert.match(broken.out, /\[1\/1\] RED  tests\/broken\.test\.cjs/, 'and the progress line still says RED: ' + JSON.stringify(broken.out));
assert.equal(broken.code, 1, 'and it fails the run');

// The width is the box's, not a constant.
const driver = `
import sys, json, os
sys.path.insert(0, "scripts")
import importlib.util
spec = importlib.util.spec_from_file_location("sweep", "scripts/sweep-guards.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({"width": m.box_width(), "cpus": os.cpu_count() or 1, "max": m.MAX_JOBS}))
`;
const w = JSON.parse(execFileSync('python3', ['-c', driver], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
assert.equal(w.width, Math.max(1, Math.min(w.max, w.cpus)), 'one job per CPU, capped: ' + JSON.stringify(w));
assert.ok(w.width <= w.cpus, 'never wider than the box: ' + JSON.stringify(w));

// And the run says which box it is on before it measures anything.
const boxline = path.join(tmp, 'boxline.cjs');
fs.writeFileSync(boxline, "require(" + JSON.stringify(path.join(root, 'tests', 'round538-harness.cjs')) + ")(async function(){ return; });\n");
const r = spawnSync('node', [boxline], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_TEST_ROOT: root }) });
const said = (r.stdout || '') + (r.stderr || '');
// Round 13624 (w9-notes): the harness's box line grew the pressure readings (cpu pressure, memory pressure) and now reads
// "box - N CPU(s), cpu pressure ..., ..." rather than "load N.NN, N live and N zombie chrome process(es)". The guard's
// point is that the harness names the box before it measures anything, so it asks for the parts that carry that meaning
// and not for the whole sentence.
assert.match(said, /round538-harness: box - \d+ CPU\(s\)/,
  'the harness names the box on every run: ' + JSON.stringify(said.slice(0, 400)));
assert.match(said, /pressure/, 'and says what the box was doing: ' + JSON.stringify(said.slice(0, 400)));
assert.match(said, /A time from this run is the box, not the guard/, 'and says what a time from it means: ' + JSON.stringify(said.slice(0, 400)));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round8577: the wall is counted apart from a red, the width is the box, and every run names the box it measured');
