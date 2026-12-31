#!/usr/bin/env node
// GUARD-BUDGET: 30
// Round 13889 (w4), tooling: a red Pages check is never silent, and a check that outlives the wait says so before the merge.
//
// The site is live at vp-player.pages.dev. 13637 turned the watch off for its cost and with it went the only line that could tell a
// lane its merge broke the deploy. This drives watch_pages with the api faked - one read when the watch is off, a named line when it is
// red - and drives the wait helper with a runner that never settles, so the merge that follows is not silent.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));

const HARNESS = String.raw`
import importlib.util, io, json, os, sys, contextlib
ROOT = sys.argv[1]
spec = importlib.util.spec_from_file_location('land', os.path.join(ROOT, 'scripts', 'land.py'))
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

SHA = 'c0ffee' + '0' * 34
URL = 'https://github.com/bhedanikhilkumar-code/video-player/runs/42'
RED = [{'name': 'Pages', 'status': 'completed', 'conclusion': 'failure', 'html_url': URL}]
GREEN = [{'name': 'Pages', 'status': 'completed', 'conclusion': 'success', 'html_url': URL}]

def watch(runs):
    calls = []
    def api(method, p, body=None, tok=None, quiet=False, **kw):
        calls.append(p)
        return {'check_runs': runs}
    land.api = api
    os.environ.pop('VP_WATCH_PAGES', None)
    buf = io.StringIO()
    with contextlib.redirect_stdout(buf):
        out = land.watch_pages(SHA, 'tok')
    return {'result': out, 'said': buf.getvalue(), 'calls': len(calls)}

def wait(settles_after):
    """settles_after None = never settles."""
    n = {'polls': 0, 'sleeps': 0}
    def runs_now():
        n['polls'] += 1
        if settles_after is None or n['polls'] <= settles_after:
            return [{'name': 'Cloudflare Pages', 'status': 'in_progress', 'conclusion': None}]
        return [{'name': 'Cloudflare Pages', 'status': 'completed', 'conclusion': 'success'}]
    said = []
    # a tree without the helper is a red, not a crash: the wait that merges past a running check silently is the defect
    fn = getattr(land, 'wait_out_holding_checks', None)
    if fn is None:
        return {'returned': 'NO-HELPER', 'said': said, 'sleeps': 0}
    got = fn(runs_now, sleep=lambda s: n.__setitem__('sleeps', n['sleeps'] + 1), say=said.append)
    return {'returned': got, 'said': said, 'sleeps': n['sleeps']}

print(json.dumps({'red': watch(RED), 'green': watch(GREEN), 'settles': wait(2), 'never': wait(None)}))
`;
const run = spawnSync('python3', ['-c', HARNESS, ROOT], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the Pages read could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').slice(-4).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a red Pages check prints a named line with the sha and the run url, on one read', () => {
  assert.equal(r.red.calls, 1, 'the red read took ' + r.red.calls + ' calls, not one');
  assert.match(r.red.said, /THE PAGES CHECK IS RED/, 'a red Pages said nothing: ' + r.red.said.trim());
  assert.match(r.red.said, /"Pages"/, 'the line does not name the check: ' + r.red.said.trim());
  assert.match(r.red.said, new RegExp(r.SHA ? r.SHA.slice(0, 8) : 'c0ffee00'), 'the line does not name the sha: ' + r.red.said.trim());
  assert.match(r.red.said, /runs\/42/, 'the line carries no run url: ' + r.red.said.trim());
  assert.equal(r.red.result, false, 'a red Pages did not report the red to its caller');
});

check('a green Pages is read once and says it is not red', () => {
  assert.equal(r.green.calls, 1, 'the green read took ' + r.green.calls + ' calls, not one');
  assert.doesNotMatch(r.green.said, /RED/, 'a green Pages printed a red line: ' + r.green.said.trim());
});

check('a check that settles is not reported as outliving the wait', () => {
  assert.equal(r.settles.returned, null, 'the wait is not driven by a helper that reports what it waited on: ' + String(r.settles.returned));
  assert.equal(r.settles.said.length, 0, 'a settled check produced an expiry line: ' + JSON.stringify(r.settles.said));
  assert.ok(r.settles.sleeps <= 3, 'the wait slept ' + r.settles.sleeps + ' times for a check that settled on the third read');
});

check('a check that outlives the wait is named before the merge', () => {
  assert.equal(r.never.returned, 'Cloudflare Pages', 'the expiry did not report the check that was still running');
  assert.equal(r.never.said.length, 1, 'the expiry said ' + r.never.said.length + ' line(s): ' + JSON.stringify(r.never.said));
  assert.match(r.never.said[0], /"Cloudflare Pages" check had not finished in 60 s; merging anyway/, 'the line does not say what it merged past: ' + r.never.said[0]);
});
if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
