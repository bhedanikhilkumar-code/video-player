// GUARD-BUDGET: 15 s - one python driver, five cases, and it finishes in about 1 s.
//
// Round 12807 (w4): an audit with nothing to report says so, and an empty list is not a failure.
//
// w3's landing at 16:21 ran the land.py that already carried failing_holes, and its audit said "The ledger has no row for
// 0 round(s) that landed since the day started: " and the call failed. The filter had done its job; the stop sat inside the
// block that ran when the UNFILTERED list was non-empty. An empty list is the one outcome that means everything is fine.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {
    'all_repairs': land.ledger_verdict(['repair:unnamed:aaaa1111', 'repair:unnamed:bbbb2222'], '1234'),
    'real_hole': land.ledger_verdict(['repair:unnamed:aaaa1111', 'unnamed:cccc3333'], '1234'),
    'empty': land.ledger_verdict([], '1234'),
    'none': land.ledger_verdict(None, '1234'),
    'mine': land.ledger_verdict(['1234'], '1234'),
}
print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-500));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.all_repairs[0], false, 'an audit whose holes are all repairs must not fail, got ' + JSON.stringify(r.all_repairs));
assert.deepEqual(r.all_repairs[2], [], 'and it must report no rows, got ' + JSON.stringify(r.all_repairs[2]));
assert.equal(r.real_hole[0], true, 'a real hole must still fail, got ' + JSON.stringify(r.real_hole));
assert.deepEqual(r.real_hole[2], ['unnamed:cccc3333'], 'and only that one, got ' + JSON.stringify(r.real_hole[2]));
assert.equal(r.empty[0], false, 'no holes must not fail, got ' + JSON.stringify(r.empty));
assert.equal(r.none[0], false, 'None must not fail, got ' + JSON.stringify(r.none));
assert.equal(r.mine[1], true, 'a hole naming this round must say so, got ' + JSON.stringify(r.mine));

console.log('round 12807: an audit with nothing to report does not fail, a real hole still does, and the empty list is the clean desk');
