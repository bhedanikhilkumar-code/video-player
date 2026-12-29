#!/usr/bin/env node
// Round 13809 (w4): a landing that carries no app code does not wait for the deploy preview, and the app-code wait is moved
// rather than deleted.
//
// GUARD-BUDGET: 20
// The wait itself is driven through wait_for_merge_check, the function main() calls, with the check-runs read stubbed to report a
// Cloudflare Pages run that is either in progress or settled - so the three cases below are the three states a landing can meet.
// The last check reads the call site, because a decision nobody calls is not a fix.
const assert = require('assert'), path = require('path'), fs = require('fs'), { spawnSync } = require('child_process');

// The tree this guard measures is the tree it lives in, unless one is named: a default of some other checkout is how a guard
// reports a fault that belongs to the wrong tree (my own 13809 abort at 05:16 measured /tmp/vr2 inside a /tmp/vbr landing).
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const HARNESS = String.raw`
import contextlib, importlib.util, io, json, os, sys
ROOT = sys.argv[1]
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
state = {'holding': True}
calls = {'n': 0}
def fake_api(method, url, tok=None, **kw):
    calls['n'] += 1
    if 'check-runs' in url:
        return {'check_runs': [{'name': 'Cloudflare Pages', 'status': 'in_progress' if state['holding'] else 'completed'}]}
    raise AssertionError('unexpected api call: %s %s' % (method, url))
land.api = fake_api
land.MERGE_CHECK_WAIT = 0.3
land.MERGE_CHECK_POLL = 0.05
out = {}
# The base has no wait_for_merge_check, so the fallback drives the wait it does have: that way the red is the OLD behaviour
# failing the new property - a tooling landing that reads the checks and waits - and not a missing attribute.
direct = getattr(land, 'wait_for_merge_check', None)
def drive(name, tooling, files, holding, watching=False):
    state['holding'] = holding
    calls['n'] = 0
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        if direct is not None:
            ret = direct('sha', 'tok', tooling, files, watching)
        else:
            ret = land.settle_checks_before_merge('sha', 'tok')
    out[name] = {'ret': ret, 'calls': calls['n'], 'text': buf.getvalue()}
drive('tooling', True, ['scripts/land.py'], True)
drive('docs', False, ['docs/landing-recipe.md'], True)
drive('settled', False, ['index.html'], False)
drive('holding', False, ['index.html'], True)
# Round w13p2 made the wait opt-in: --pages-watch is the only door now, so the cases that still have to wait ask for it.
drive('watching', False, ['index.html'], True, True)
drive('watching_settled', False, ['index.html'], False, True)
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-c', HARNESS, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the merge wait could not be driven at all :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim());
let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('a tooling landing does not wait and does not even read the checks', () => {
  assert.equal(r.tooling.calls, 0, 'it read the check runs ' + r.tooling.calls + ' time(s) for a landing with no app code');
  assert.equal(r.tooling.ret, 0, 'it waited ' + r.tooling.ret + ' s for a landing with no app code');
  assert.match(r.tooling.text, /does not wait for the deploy preview/, 'the log does not say why this landing did not wait: ' + r.tooling.text);
});

check('a docs-only landing takes the same path, so the flag is not the only door', () => {
  assert.equal(r.docs.calls, 0, 'it read the check runs ' + r.docs.calls + ' time(s) for a landing with no app code');
  assert.equal(r.docs.ret, 0, 'it waited ' + r.docs.ret + ' s for a landing with no app code');
});

// Round w13p2, from main and w24's two 405s: the Pages check takes about 90 s and the fleet moves main every ten to thirty,
// so a landing that waited only went stale and was refused with a 405. No landing waits for it unless --pages-watch asks.
check('an app-code landing does not wait for the preview either, and says so', () => {
  assert.equal(r.settled.ret, 0, 'it waited ' + r.settled.ret + ' s on a check that had already settled');
  assert.equal(r.settled.calls, 0, 'it read the check runs ' + r.settled.calls + ' time(s) although no landing waits now');
  assert.match(r.settled.text, /does not wait for the deploy preview/, 'the log does not say why it did not wait: ' + r.settled.text);
});

check('--pages-watch still waits, and names the check when it gives up', () => {
  assert.ok(r.watching.ret > 0, 'the opt-in path did not wait at all: ' + r.watching.ret);
  assert.ok(r.watching.calls >= 2, 'it did not poll the check it was waiting on: ' + r.watching.calls + ' read(s)');
  assert.match(r.watching.text, /Cloudflare Pages/, 'the give-up line does not name the check: ' + r.watching.text);
  assert.match(r.watching.text, /merge is attempted anyway|settled after/, 'the give-up line does not say what happens next: ' + r.watching.text);
});

check('--pages-watch on a check that has settled does not sit out the wait', () => {
  assert.equal(r.watching_settled.ret, 0, 'it waited ' + r.watching_settled.ret + ' s on a settled check');
  assert.equal(r.watching_settled.calls, 1, 'it read the check runs ' + r.watching_settled.calls + ' time(s) for one settled check');
});

check('main() takes the wait from the landing it is running', () => {
  const src = fs.readFileSync(LAND, 'utf8');
  assert.match(src, /wait_for_merge_check\(sha, tok, args\.tooling, args\.files, bool\(getattr\(args, 'pages_watch', False\)\)\)/,
    'main() does not call wait_for_merge_check with the landing\'s own tooling flag, file list and pages-watch flag');
  assert.ok(!/^\s+settle_checks_before_merge\(sha, tok\)\s*$/m.test(src),
    'main() still calls settle_checks_before_merge directly, so the decision is bypassed');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
