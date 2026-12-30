// GUARD-BUDGET: 15 s - it parses one workflow file and asserts what it must carry; nothing is spawned.
//
// Round 13477 (w9): the browser sample runs, and the file that says so cannot quietly become a promise again.
//
// The Browser suite workflow had never executed - total_count 0 for its whole life - while 6318 browser guards sat in the tree
// with nothing running them. The repair is a nightly sample of forty that calls the sweep's own rotating slice. This guard
// holds the parts that make it real: a schedule AND a manual dispatch (a schedule here is delivered hours late, so it cannot
// be the only way in), the counter cached so tonight is not last night's forty, the sweep called rather than a new sampler,
// the record written, and the budget rule run against tonight's measurement.
//
// It fails on the base because the workflow does not exist there, and names that.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const FILE = path.join(ROOT, '.github', 'workflows', 'browser-sample.yml');

assert.ok(fs.existsSync(FILE), 'the browser sample workflow is missing: ' + FILE);

const PY = String.raw`
import json, sys, yaml
d = yaml.safe_load(open(sys.argv[1], encoding='utf-8'))
on = d.get(True) or d.get('on') or {}
job = list((d.get('jobs') or {}).values())[0]
steps = job.get('steps') or []
runs = [s.get('run', '') for s in steps]
text = open(sys.argv[1], encoding='utf-8').read()
print(json.dumps({
  'schedule': [c.get('cron') for c in (on.get('schedule') or [])],
  'dispatch': 'workflow_dispatch' in on,
  'cached': any('cache' in str(s.get('uses', '')) and 'offset' in str(s) for s in steps),
  'sweep': any('sweep-guards.py' in r and '--browser-sample' in r for r in runs),
  'record': any('record-guard-costs.py' in r for r in runs),
  'ratchet': any('VP_GUARD_COSTS' in r and 'round13475' in r for r in runs),
  'late_hours': 'hours late' in text,
  'timeout': job.get('timeout-minutes'),
}))
`;
const py = spawnSync('python3', ['-c', PY, FILE], { encoding: 'utf8' });
assert.equal(py.status, 0, 'the workflow should parse: ' + (py.stderr || py.stdout).slice(-1500));
const w = JSON.parse(py.stdout.trim().split('\n').pop());

assert.ok(w.schedule.length >= 1, 'a nightly sample needs a schedule: ' + JSON.stringify(w));
assert.equal(w.dispatch, true, 'the schedule is delivered hours late, so a manual dispatch has to be there too');
assert.equal(w.late_hours, true, 'the file has to say what the schedule is worth, with the evidence, like the tip-check comment');
assert.equal(w.cached, true, 'the slice counter has to be cached, or every night runs the same forty guards');
assert.equal(w.sweep, true, 'the sample has to call the sweep\'s own browser slice rather than invent a sampler');
assert.equal(w.record, true, 'the night\'s costs have to be written where the next run can read them');
assert.equal(w.ratchet, true, 'the budget rule has to run against tonight\'s measurement, not the last committed record');

console.log('OK the browser sample runs nightly on the sweep\'s own slice: ' + w.schedule.join(', ')
  + ', dispatchable, counter cached, costs recorded, budget rule run');
