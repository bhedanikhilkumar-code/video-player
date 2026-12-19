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

// and the caller has to use it: the source that failed the call must go through the function the guard just proved
const src = fs.readFileSync(LAND, 'utf8');
assert.ok(/_new = failing_holes\(missing_rows\)/.test(src),
  'the caller must decide through failing_holes, not filter inline');
assert.ok(/missing_rows = _new\n/.test(src), 'and the filtered list must be what it fails on');
assert.ok(/missing_rows = _new or missing_rows/.test(src) === false,
  'the "or the full list" fallback must be gone: it turns an empty filtered list back into the unfiltered one');

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round 12774: a landing does not fail on holes older than itself, and still fails on a real one');
