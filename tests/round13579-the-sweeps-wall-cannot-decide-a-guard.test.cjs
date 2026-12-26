// Round 13591 (w9-notes): the sweep's wall may not decide a guard's result.
//
// round13358 declares 180 s and legitimately takes 111 s. A sweep whose wall is 100 s kills it at 100 s - inside its own
// declaration, so the overrun rule from round 13543 cannot see it, and it is reported as a timeout, which reads as the
// guard being slow or broken. The instrument decided the answer and said nothing about having done so. Two things now hold, and both are driven here:
//   1. a guard killed by a wall shorter than its own declaration is reported as UNMEASURED with both numbers, counted as
//      did-not-finish rather than red, and never as an overrun of a declaration it never exceeded;
//   2. the same holds when run_one is called directly, so the record carries wall_bound and the sentence a caller reads.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const sweep = path.join(root, 'scripts', 'sweep-guards.py');

// A guard that declares 180 s and takes about 3 s: longer than the wall this test gives the sweep, far shorter than its
// own declaration. Nothing about it is a browser or a tree.
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sweep-wall-'));
fs.mkdirSync(path.join(tmp, 'tests'));
const guard = path.join(tmp, 'tests', 'round9000-a-slow-guard.test.cjs');
fs.writeFileSync(guard, [
  '// GUARD-BUDGET: 180 s - it sleeps, which is the point of the fixture.',
  'const end = Date.now() + 3000;',
  'while (Date.now() < end) {}',
  'console.log("PASS the slow fixture finished");',
  ''
].join('\n'));

// 1. a guard killed by a wall shorter than its own declaration is reported as unmeasured, not as a verdict.
const run = spawnSync('python3', [sweep, '--root', tmp, '--timeout', '1', '--no-browser', '--json'],
  { cwd: root, encoding: 'utf8', timeout: 120000 });
assert.equal(run.status, 2, 'an unfinished guard is did-not-finish (exit 2), not red (exit 1) and not passing (exit 0): ' +
  (run.stdout || '').slice(-600) + (run.stderr || '').slice(-400));
let payload = null;
try { payload = JSON.parse(run.stdout); } catch (e) { payload = null; }
assert.ok(payload, 'the sweep printed its JSON document (' + (run.stdout || '').slice(-400) + ')');
const unm = (payload.unmeasured_by_wall || [])[0] || null;
assert.ok(unm, 'the payload names the guard the wall decided (' + JSON.stringify(payload).slice(0, 400) + ')');
assert.equal(unm.guard, 'tests/round9000-a-slow-guard.test.cjs', 'and it is the one that was killed');
assert.equal(unm.declared, 180, 'with the declaration it never exceeded (' + JSON.stringify(unm) + ')');
assert.equal(unm.wall, 1, 'and the wall that killed it');
assert.match(String(unm.why), /the 1 s wall killed it at \d+ s while it declares 180 s/, 'and the sentence says the wall decided it');
assert.equal((payload.over_budget || []).length, 0, 'a wall kill inside the declaration is not an overrun');

// 2. when the wall is forced shorter than the declaration, the record says the wall decided it.
const probe = `
import importlib.util, json, os
spec = importlib.util.spec_from_file_location('sweep', ${JSON.stringify(sweep)})
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
r = m.run_one(${JSON.stringify(tmp)}, 'round9000-a-slow-guard.test.cjs', 1, 1)
print(json.dumps({k: r.get(k) for k in ('timed_out','over_budget','wall_bound','unmeasured','budget','wall')}))
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 60000 });
const r = JSON.parse(out.trim().split('\n').pop());
assert.equal(r.timed_out, true, 'the forced wall does kill it (' + out + ')');
assert.ok(!r.over_budget, 'and that is not an overrun - it was killed inside its own declaration');
assert.equal(r.wall_bound, true, 'so the record says the wall decided it (' + out + ')');
assert.match(String(r.unmeasured), /wall killed it at \d+ s while it declares 180 s/, 'and names the wall and the declaration (' + out + ')');

console.log('PASS a guard killed by a wall shorter than its declaration is unmeasured, in the report and in the payload');
