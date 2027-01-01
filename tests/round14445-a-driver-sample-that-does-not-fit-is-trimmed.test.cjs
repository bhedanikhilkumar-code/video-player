// Round W13B2NUM (w13): a declared GUARD-BUDGET is a ceiling, not a measurement. w16's 14434 drew ten driver guards that
// declare 120 s between them and aborted with "this round's own sample does not fit this call" - while the same guards
// measured 12.4 s, 1.9 s and 7.4 s on the day. The drivers were never trimmed; only the second tier was.
//
// A sample that does not fit is trimmed now: a guard whose own file the round ships always runs, the rest run in ascending
// declared cost, and the ones left out are named for the nightly sweep. This guard drives that trim directly, because the
// decision is arithmetic and the landing that hit it spent a whole call learning it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(root, 'scripts', 'land.py');

function drive(body) {
  const script = `
import importlib.util, json
spec = importlib.util.spec_from_file_location("land", ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
${body}
`;
  const file = path.join(os.tmpdir(), 'trimdrivers-' + process.pid + '-' + Math.random().toString(16).slice(2) + '.py');
  fs.writeFileSync(file, script);
  return JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());
}

const got = drive(`
budgets = {"tests/own.test.cjs": 40, "tests/a.test.cjs": 30, "tests/b.test.cjs": 15, "tests/c.test.cjs": 12,
           "tests/d.test.cjs": 8, "tests/e.test.cjs": 5, "tests/f.test.cjs": 4, "tests/g.test.cjs": 3,
           "tests/h.test.cjs": 2, "tests/i.test.cjs": 1}
m.guard_budget = lambda src, budget, rel: float(budgets[rel])
dchosen = [('p', rel, '') for rel in budgets]
def run(left):
    kept, dropped, spent = m.trim_drivers(dchosen, {"tests/own.test.cjs"}, left, 0)
    return {"kept": [k[1] for k in kept], "dropped": [d[0] for d in dropped], "spent": spent}
print(json.dumps({"tight": run(30), "roomy": run(100), "none": run(0)}))
`);

assert.ok(got.tight.kept.includes('tests/own.test.cjs'), "the round's own guard always runs (" + JSON.stringify(got.tight) + ')');
assert.ok(got.none.kept.includes('tests/own.test.cjs'), 'even when the call has no room left (' + JSON.stringify(got.none) + ')');
assert.equal(got.tight.dropped.length, 9, 'with 30 s of room the nine other drivers are named, not run (' + JSON.stringify(got.tight) + ')');
assert.ok(got.roomy.kept.length > got.tight.kept.length, 'more room runs more guards (' + JSON.stringify(got.roomy) + ')');
assert.ok(got.roomy.kept.includes('tests/i.test.cjs'), 'the cheapest guard runs first (' + JSON.stringify(got.roomy) + ')');
assert.equal(got.tight.dropped.length + got.tight.kept.length, 10, 'every driver is either run or named (' + JSON.stringify(got.tight) + ')');

const source = fs.readFileSync(LAND, 'utf8');
const trimAt = source.indexOf('kept_d, dropped_d, _spent_d = trim_drivers(');
const stopAt = source.split("\n").findIndex((l) => l.includes("stop(4, ") && l.includes("does not fit this call"));
assert.ok(trimAt > 0, 'the landing trims the drivers');
const trimLine = source.split("\n").findIndex((l) => l.includes("_spent_d = trim_drivers("));
assert.ok(trimLine > 0 && trimLine < stopAt, "and trims them before the refusal (" + trimLine + " vs " + stopAt + ")");

console.log('ok: a driver sample that does not fit is trimmed to the call, cheapest first, and the rest go to the sweep');
