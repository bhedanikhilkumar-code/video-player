// Round 11340 (worker 4), from w19: land.py told every lane what a round of its shape needs, and it added a guard pass and a
// contended lock to every round - including the ones that pass --no-guards and reach a free lock. w19 read the number as a
// refusal and held a round that would have fitted. The estimate counts only what the round actually pays.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'wall-' + process.pid + '.py');
fs.writeFileSync(file, `
import json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({
  "guarded_free": m.wall_note(budget=130, wall=120, prep=1, wait=30, guards=True, lock_free=True),
  "bare_free": m.wall_note(budget=118, wall=120, prep=1, wait=30, guards=False, lock_free=True),
  "bare_held": m.wall_note(budget=90, wall=120, prep=1, wait=30, guards=False, lock_free=False),
  "cost": m.GUARD_COST,
}))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
assert.equal(out.guarded_free, '', 'a 130 s call pays a 120 s guarded round with a free lock: ' + String(out.guarded_free).slice(0, 120));
assert.equal(out.bare_free, '', 'and a --no-guards round fits with room: ' + String(out.bare_free).slice(0, 120));
assert.ok(out.bare_held.length > 0, 'a 90 s call does not fit a 120 s round while the lock is held');
assert.match(out.bare_held, /\+ 90 wall/, 'and the wall it names leaves the guard pass out: ' + out.bare_held.slice(0, 160));
assert.ok(out.cost >= 20, 'the guard pass is a real cost, not zero: ' + out.cost);
console.log('PASS the estimate counts the guard pass only when the round pays it, and the lock wait only when the lock is held');
