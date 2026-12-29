// GUARD-BUDGET: 30 s - it writes two small guards into a temporary tree and runs the sweep against them. The only clock it
// waits on is the sweep's own five second wall, twice, so its cost is that wall and nothing else.
//
// Round 13543 (w6): a guard that overruns the budget it declares is a red, not a silence.
//
// A guard killed at the sweep's wall was counted as "did not finish", which is honest for a guard whose declaration is
// longer than the wall and a hole for one whose declaration is shorter: the ratchet in round13475 reads a cost record, and
// a guard that never returned writes nothing into it. Round 13162 is the case that named this - it declares 90 s, was still
// running at 100 s, and no record anywhere said so.
//
// So the overrun is a verdict: the guard is named with the declaration it broke and the time it reached. The control here
// is the other half of the rule, because a sweep that called every kill a red would send a lane to fix a guard the sweep
// simply did not give its declared time to.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const tree = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-overrun-'));
fs.mkdirSync(path.join(tree, 'tests'));

// declares one second, then works for nine: it overruns its own declaration inside any wall shorter than nine seconds
fs.writeFileSync(path.join(tree, 'tests', 'overrun.test.cjs'),
  "// GUARD-BUDGET: 1 s - declares one second and then works for nine.\n" +
  "setTimeout(() => { console.log('overrun finished'); }, 9000);\n");

// declares thirty seconds, so a kill at the five second wall is the sweep being impatient, not the guard overrunning
fs.writeFileSync(path.join(tree, 'tests', 'patient.test.cjs'),
  "// GUARD-BUDGET: 30 s - declares thirty seconds, so a five second wall is the sweep's clock and not this guard's budget.\n" +
  "setTimeout(() => { console.log('patient finished'); }, 9000);\n");

const argv = [path.join(ROOT, 'scripts', 'sweep-guards.py'), '--root', tree, '--no-browser', '--timeout', '5'];
const text = spawnSync('python3', argv, { cwd: ROOT, encoding: 'utf8' });
const run = spawnSync('python3', argv.concat(['--json']), { cwd: ROOT, encoding: 'utf8' });

assert.equal(text.status, 1, 'a guard that overran the budget it declares must make the sweep exit red: ' +
  text.status + ' ' + (text.stdout || '') + (text.stderr || ''));
assert.equal(run.status, 1, 'the JSON run must exit red too: ' + run.status + ' ' + (run.stdout || ''));
const payload = JSON.parse(run.stdout);
const over = payload.over_budget || [];
assert.equal(over.length, 1, 'exactly one guard overran its own declaration, and it must be recorded as such: ' +
  JSON.stringify(over));
assert.equal(over[0].guard, 'tests/overrun.test.cjs');
assert.equal(over[0].overran.declared, 1, 'the record must name the declaration it broke');
assert.ok(over[0].overran.reached >= 4, 'the record must name the time it reached, not the wall: ' +
  JSON.stringify(over[0].overran));
assert.ok(payload.red.some((r) => r.guard === 'tests/overrun.test.cjs'), 'an overrun is a red, so it travels in red');
assert.ok((payload.timed_out || []).some((r) => r.guard === 'tests/patient.test.cjs'),
  'the guard whose declaration is longer than the wall is a timeout, not a red: ' + JSON.stringify(payload.timed_out));
assert.ok(!payload.red.some((r) => r.guard === 'tests/patient.test.cjs'),
  'a guard the sweep did not give its declared time to must not be called red');
assert.match(text.stdout, /tests\/overrun\.test\.cjs overran the 1 s it declares and was killed at [45]s/,
  'the line must name the guard, the declaration and the time it reached: ' + text.stdout);
assert.match(text.stdout, /TIME tests\/patient\.test\.cjs/, 'the impatient kill stays a timeout in the line too: ' + text.stdout);

fs.rmSync(tree, { recursive: true, force: true });
console.log('a guard that overruns its declared budget is red and named, and one the wall cut short is not');
