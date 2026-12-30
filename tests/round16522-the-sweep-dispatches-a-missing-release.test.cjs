// GUARD-BUDGET: 20 s - measured 1 s in this box's own pool on 2026-12-30 (one python import), plus margin.
// Round 16522 (w13), from main: a tag whose Release never arrived is dispatched by the sweep.
//
// Naming it is half the job. A tag with no Release is the same state a killed call leaves, and the sweep is the thing that finishes
// what a killed call left - so it dispatches the workflow for that tag, and waits rather than doubling a run already in flight.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const py = [
  'import importlib.util, io, sys, contextlib, json, urllib.error',
  'spec = importlib.util.spec_from_file_location("landmod", sys.argv[1])',
  'm = importlib.util.module_from_spec(spec)',
  'try:',
  '    spec.loader.exec_module(m)',
  'except SystemExit:',
  '    pass',
  'm.recent_merge_shas = lambda tok, limit=20: ["a" * 40]',
  'm.version_in_commit = lambda tok, sha: "380.2.0"',
  'm.tag_name_for = lambda v: "v380.2"',
  'm.tags_on_origin = lambda root: ["v380.2"]',
  'calls = []',
  'def fake_api(method, path, body=None, tok=None, quiet=False):',
  '    calls.append((method, path))',
  '    raise urllib.error.HTTPError(path, 404, "Not Found", {}, None)',
  'm.api = fake_api',
  'dispatched = []',
  'm.dispatch_release_workflow = lambda tok, tag: dispatched.append(tag)',
  'buf = io.StringIO()',
  'with contextlib.redirect_stdout(buf):',
  '    m.sweep_untagged_merges(None, publish=False)',
  'print(json.dumps({"out": buf.getvalue(), "dispatched": dispatched}))',
].join('\n');

const got = JSON.parse(execFileSync('python3', ['-c', py, path.join(ROOT, 'scripts', 'land.py')], { encoding: 'utf8' }).trim());
assert.match(got.out, /no Release names it/, 'the sweep should still name the tag, and it said: ' + got.out.slice(0, 300));
assert.deepEqual(got.dispatched, ['v380.2'],
  'the sweep should dispatch the workflow for the tag that owes a Release, and it dispatched: ' + JSON.stringify(got.dispatched));

console.log('round 16522: a tag whose Release never arrived is named and dispatched by the sweep');
