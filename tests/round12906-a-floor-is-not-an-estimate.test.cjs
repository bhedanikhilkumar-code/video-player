// GUARD-BUDGET: 15 s - one python driver that calls two sentence builders, no network.
//
// Round 12906 (w4): a floor is not an estimate.
//
// w2's 12895 opened with "needs about 208 s of work (118 prep + 90 wall)" against a 105 s call, revised after the gate to
// "the gate took 29.2 s, so this round needs about 79 s of this 105 s call", and took 89.3 s. The opening was a shape
// constant labelled as an estimate of that round; a lane reading it over-budgets or skips a round it could land.
//
// The property the guard holds is not the wording for its own sake: a figure printed BEFORE anything has run must not claim to
// estimate this round, and a figure derived from a measurement must name the measurement it came from. Both must still carry
// the numbers and the advice, because the advice is what a lane acts on.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, json

LAND = ${JSON.stringify(LAND)}
spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {}
out['has_helpers'] = (hasattr(land, 'floor_line') and hasattr(land, 'estimate_line')
                      and hasattr(land, 'shape_costs') and hasattr(land, 'floor_for_shape')
                      and hasattr(land, 'floor_verdict'))
if out['has_helpers']:
    out['floor'] = land.floor_line(105, 118, 90, 20, 'the wall itself')
    out['est_fits'] = land.estimate_line(29.2, 79, 105, False)
    out['est_over'] = land.estimate_line(29.2, 160, 105, True)
    out['costs_guards'] = list(land.shape_costs(1, guards=True, lock_free=False))
    out['costs_noguards'] = list(land.shape_costs(1, guards=False, lock_free=False))
    out['costs_free'] = list(land.shape_costs(1, guards=False, lock_free=True))
    out['floor_guards'] = land.floor_for_shape(1, guards=True)
    out['verdict_under'] = land.floor_verdict(151, 0.0, 33.4)
    out['verdict_over'] = land.floor_verdict(30, 9.0, 22.0)
    out['verdict_none'] = land.floor_verdict(None, 0.0, 12.0)
print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-700));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.has_helpers, true, 'floor_line and estimate_line exist, so the framing is one thing a guard can drive');

// the floor: it says it is a floor, and it does not claim the gate has run
assert.match(r.floor, /floor/, 'the opening number calls itself a floor: ' + r.floor);
assert.match(r.floor, /not an estimate of this round/, 'and says plainly that it is not an estimate of this round');
assert.doesNotMatch(r.floor, /the gate took/, 'and does not pretend a measurement happened: ' + r.floor);

// ... and it still carries every number and the advice, because that is what a lane acts on
assert.match(r.floor, /105/, 'the call budget is still named');
assert.match(r.floor, /208/, 'the floor is still the prep plus the wall, not a new number: ' + r.floor);
assert.match(r.floor, /the wall itself/, 'the shortfall it is short on is still named');
assert.match(r.floor, /VP_CALL_BUDGET/, 'and the advice is still there');

// the estimate: it says it is an estimate, and it names the measurement it is derived from
assert.match(r.est_fits, /estimate rather than a floor/, 'the post-gate figure says it is an estimate: ' + r.est_fits);
assert.match(r.est_fits, /the gate took 29\.2 s/, 'and names the measurement it came from: ' + r.est_fits);
assert.match(r.est_fits, /79/, 'and still carries the number a lane acts on');
assert.match(r.est_over, /estimate rather than a floor/, 'the over-budget branch is an estimate too');
assert.match(r.est_over, /VP_CALL_BUDGET/, 'and still tells the lane what to do about it');

// the two sentences are different sentences: an estimate is not a floor wearing a different number
assert.notEqual(r.floor, r.est_fits, 'the floor and the estimate are not the same line');

// the floor the finish compares itself against is the same arithmetic the lane was told
assert.deepEqual(r.costs_guards, [1, 120, 30], 'a guards round pays the wall, the guard pass inside it, and the wait: ' + JSON.stringify(r.costs_guards));
assert.deepEqual(r.costs_noguards, [1, 90, 30], '--no-guards drops the guard pass out of the wall and nothing else: ' + JSON.stringify(r.costs_noguards));
assert.deepEqual(r.costs_free, [1, 90, 0], 'a free lock pays no wait: ' + JSON.stringify(r.costs_free));
assert.equal(r.floor_guards, 151, 'the floor is the three costs added, not a fourth number: ' + r.floor_guards);

// every finish measures the floor for free
assert.match(r.verdict_under, /floor said 151 s/, 'the verdict names the floor it was given: ' + r.verdict_under);
assert.match(r.verdict_under, /33\.4 s/, 'and the time the landing actually took');
assert.match(r.verdict_under, /under the floor/, 'and which side of it the landing fell on');
assert.match(r.verdict_over, /gate 9\.0 s in an earlier call \+ 22\.0 s here/, 'a split landing adds the gate back in: ' + r.verdict_over);
assert.equal(r.verdict_none, '', 'a landing with no floor recorded says nothing rather than inventing one');

console.log('round 12906: the opening number is a floor that says so, only the post-gate figure is an estimate, and every finish measures the floor for free');
