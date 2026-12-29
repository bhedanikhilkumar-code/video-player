// GUARD-BUDGET: 15 s - one python driver, three cases, and it finishes in about 1 s.
//
// Round 12774 (w4): a landing does not fail on holes older than itself, and does fail on one that is not.
//
// My own 12757 shipped the audit half and then broke the caller: it filtered the repairs with `_new or missing_rows`,
// which reads as "the filtered list, falling back to the full one" and falls straight back when every hole is a repair.
// So the filter existed and did nothing, and every landing since merged and then aborted on holes older than itself -
// 12770 at 13:44 printed "13 hole(s) ... are repairs, not failures" and then failed the call on those same 13.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'repairs-'));

const DRIVER = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {
    'all_repairs': land.failing_holes(['repair:unnamed:aaaa1111', 'repair:unnamed:bbbb2222']),
    'mixed': land.failing_holes(['repair:unnamed:aaaa1111', 'unnamed:cccc3333']),
    'empty': land.failing_holes([]),
    'none': land.failing_holes(None),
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

// the case that must fail on the base: every hole a repair means no failure at all
assert.deepEqual(r.all_repairs, [], 'a landing whose holes are all repairs must not fail, got ' + JSON.stringify(r.all_repairs));
// and the case that must still fail: a hole that is not a repair
assert.deepEqual(r.mixed, ['unnamed:cccc3333'], 'a real hole must still fail, and only that one, got ' + JSON.stringify(r.mixed));
assert.deepEqual(r.empty, [], 'no holes is no failure');
assert.deepEqual(r.none, [], 'no list is no failure');

// Round 13116 (w4): this pinned `_new = failing_holes(missing_rows)` in the caller. Round 12807 moved that decision into
// ledger_verdict, which is the caller's single door now and calls failing_holes itself - so the line the guard knew is gone
// while the property it names is not, and the guard was measuring the shape of a call site rather than the decision. The
// decision is DRIVEN here through that door, and the source check is only that no inline filter survived anywhere.
const VERDICT = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
print('RESULT ' + json.dumps({
    'repairs_only': land.ledger_verdict(['repair:unnamed:aaaa1111', 'repair:unnamed:bbbb2222'], '13000'),
    'with_hole': land.ledger_verdict(['repair:unnamed:aaaa1111', 'unnamed:cccc3333'], '13000'),
    'empty': land.ledger_verdict([], '13000'),
}))
`;
const verdictLine = spawnSync('python3', ['-c', VERDICT], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
}).stdout.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(verdictLine, 'the caller door ran');
const verdict = JSON.parse(verdictLine.slice('RESULT '.length));
assert.deepEqual(verdict.repairs_only, [false, false, []],
  'repairs only is not a failure through the caller door, got ' + JSON.stringify(verdict.repairs_only));
assert.deepEqual(verdict.with_hole, [true, false, ['unnamed:cccc3333']],
  'a real hole still fails, and only that one, got ' + JSON.stringify(verdict.with_hole));
assert.deepEqual(verdict.empty, [false, false, []], 'no holes is no failure through that door');

const src = fs.readFileSync(LAND, 'utf8');
const filters = (src.match(/startswith\('repair:'\)/g) || []).length;
assert.equal(filters, 1, 'exactly one place decides what a repair is, and it is the function both doors go through: ' + filters);
assert.ok(/def ledger_verdict\(missing_rows, number=None\):[\s\S]{0,1200}?rows = failing_holes\(missing_rows\)/.test(src),
  'the caller door asks failing_holes, it does not filter inline');
assert.ok(/missing_rows = _new or missing_rows/.test(src) === false,
  'the "or the full list" fallback must be gone: it turns an empty filtered list back into the unfiltered one');

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round 12774: a landing does not fail on holes older than itself, and still fails on a real one');
