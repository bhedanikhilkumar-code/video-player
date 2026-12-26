// Round w13d (w13), from main and the night's release trail: the package-and-release workflow serializes every publish on one
// concurrency group, so a landing that dispatches while a run is queued only joins the queue behind it. Six runs ended
// cancelled after 11 to 18 minutes in actions/checkout and four more sat pending behind them, each one a landing that
// dispatched again because it could not see the queue.
//
// The rule asserted here: a queued, pending or working run is the Release on its way, and a landing waits for it instead of
// adding a second one. Nothing queued means the dispatch happens exactly once. And a queue that cannot be read does not
// become a dispatch - the tag is cut and the Release is owed, which is the honest state.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dispatchguard-'));
const run = path.join(dir, 'run.py');
fs.writeFileSync(run, `
import contextlib, importlib.util, io, json, sys, urllib.error
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

MODE = sys.argv[1]
posted = []
def fake_api(method, path_, body=None, tok=None, quiet=False):
    if method == 'GET' and '/actions/workflows/' in path_:
        if MODE == 'unreadable':
            raise urllib.error.HTTPError(path_, 403, 'Forbidden', {}, io.BytesIO(b'{}'))
        if MODE == 'queued':
            return {'workflow_runs': [{'id': 51852003557, 'status': 'queued'}, {'id': 1, 'status': 'completed'}]}
        if MODE == 'working':
            return {'workflow_runs': [{'id': 51850779070, 'status': 'in_progress'}]}
        return {'workflow_runs': [{'id': 9, 'status': 'completed'}]}
    if method == 'POST' and path_.endswith('/dispatches'):
        posted.append(body)
        return {}
    return {}
m.api = fake_api
buf = io.StringIO()
with contextlib.redirect_stdout(buf):
    got = m.dispatch_release_workflow('t', 'v93.5')
print(json.dumps({'posted': posted, 'lines': [l for l in buf.getvalue().splitlines() if l.strip()]}))
`);

function drive(mode) {
  const raw = execFileSync('python3', [run, mode], { cwd: root, encoding: 'utf8',
    env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
  return JSON.parse(raw.split('\n').filter((l) => l.startsWith('{')).pop());
}

const queued = drive('queued');
assert.deepEqual(queued.posted, [], 'a queued publish is not dispatched over: ' + JSON.stringify(queued));
assert.ok(queued.lines.some((l) => /is already queued \(id 51852003557\).*waits for that one/.test(l)),
  'and the landing says which run it is waiting for: ' + JSON.stringify(queued.lines));

const working = drive('working');
assert.deepEqual(working.posted, [], 'a publish that is working is waited for too: ' + JSON.stringify(working));

const free = drive('free');
assert.equal(free.posted.length, 1, 'with nothing queued the dispatch happens: ' + JSON.stringify(free));
assert.equal((free.posted[0] || {}).inputs.tag, 'v93.5', 'for this landing own tag');

const blind = drive('unreadable');
assert.deepEqual(blind.posted, [], 'a queue that cannot be read does not become a dispatch: ' + JSON.stringify(blind));
assert.ok(blind.lines.some((l) => /the Release is owed/.test(l)), 'and it says the Release is owed: ' + JSON.stringify(blind.lines));

console.log('PASS a publish already queued is waited for, and only a free queue gets a dispatch');
