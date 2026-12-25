#!/usr/bin/env node
// GUARD-BUDGET: 15 s - one python driver over a fake api and a fake clock, no network and no sleeping.
// Round 13955 (w4), tooling: --no-watch reads the Pages check once instead of skipping it.
//
// 13637 turned the watch off for its cost and 13889 gave the off path one read, so a red Pages is still seen. --no-watch was never
// wired to that read: it skips the call, so a lane that asks for no wait also gets no line. This drives watch_pages with the lane's
// own flag and counts what it did: one read, no sleep, the same red answer - and, so the flag cannot be faked by "always one read",
// the watch still watches when the lane did not ask for it.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, io, json, os, sys

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

GREEN = {'check_runs': [{'name': 'Cloudflare Pages', 'status': 'completed', 'conclusion': 'success'}]}
RED = {'check_runs': [{'name': 'Cloudflare Pages', 'status': 'completed', 'conclusion': 'failure'}]}
PENDING = {'check_runs': [{'name': 'Cloudflare Pages', 'status': 'in_progress', 'conclusion': None}]}

real_api, real_sleep = land.api, land.time.sleep

def drive(reply, once, watch_env):
    seen = {'n': 0}
    slept = []
    def fake_api(method, path, body=None, tok=None):
        seen['n'] += 1
        return reply
    def fake_sleep(s):
        slept.append(s)
    buf = io.StringIO()
    old, old_env = sys.stdout, os.environ.get('VP_WATCH_PAGES')
    sys.stdout = buf
    err = None
    value = None
    try:
        land.api, land.time.sleep = fake_api, fake_sleep
        if watch_env is None:
            os.environ.pop('VP_WATCH_PAGES', None)
        else:
            os.environ['VP_WATCH_PAGES'] = watch_env
        kwargs = {'once': once} if once is not None else {}
        value = land.watch_pages('abcdef1234567890', None, limit=60, **kwargs)
    except TypeError as e:
        # the base has no once parameter: record it and let every check fail on its own terms rather than stopping the driver
        err = str(e)
    finally:
        land.api, land.time.sleep = real_api, real_sleep
        sys.stdout = old
        if old_env is None:
            os.environ.pop('VP_WATCH_PAGES', None)
        else:
            os.environ['VP_WATCH_PAGES'] = old_env
    return {'calls': seen['n'], 'slept': slept, 'value': value, 'said': buf.getvalue(), 'error': err}

out = {}
out['no_watch_green'] = drive(GREEN, True, '1')
out['no_watch_red'] = drive(RED, True, '1')
out['default_green'] = drive(GREEN, False, None)
out['watched'] = drive(PENDING, False, '1')
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the watch could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
const src = fs.readFileSync(LAND, 'utf8');
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('--no-watch reads the check once and does not wait', () => {
  assert.equal(r.no_watch_green.error, null, 'the watch cannot take the flag at all: ' + r.no_watch_green.error);
  assert.equal(r.no_watch_green.calls, 1, 'it made ' + r.no_watch_green.calls + ' read(s)');
  assert.equal(r.no_watch_green.slept.length, 0, 'it slept ' + r.no_watch_green.slept.length + ' time(s) waiting');
});

check('--no-watch still answers a red Pages with the red verdict', () => {
  assert.equal(r.no_watch_red.error, null, 'the watch cannot take the flag at all: ' + r.no_watch_red.error);
  assert.equal(r.no_watch_red.calls, 1, 'it made ' + r.no_watch_red.calls + ' read(s)');
  assert.equal(r.no_watch_red.value, false, 'a red Pages came back as ' + JSON.stringify(r.no_watch_red.value) + ', not False');
  assert.match(r.no_watch_red.said, /revert/, 'the red read printed nothing a lane could act on');
});

check('the default (watch off) is still one read, not zero', () => {
  assert.equal(r.default_green.error, null, 'the watch cannot be driven: ' + r.default_green.error);
  assert.equal(r.default_green.calls, 1, 'it made ' + r.default_green.calls + ' read(s)');
  assert.equal(r.default_green.slept.length, 0, 'it slept ' + r.default_green.slept.length + ' time(s)');
});

check('a lane that did not ask for --no-watch still gets a watch', () => {
  assert.equal(r.watched.error, null, 'the watch cannot be driven: ' + r.watched.error);
  assert.ok(r.watched.calls >= 2, 'the watch made only ' + r.watched.calls + ' read(s), so it is not watching');
  assert.ok(r.watched.slept.length >= 1, 'the watch never waited');
});

check('both landing call sites hand the flag to the watch', () => {
  const wired = (src.match(/watch_pages\(merge\['sha'\], tok, once=args\.no_watch\)/g) || []).length;
  assert.equal(wired, 2, 'the flag reaches the watch at ' + wired + ' of 2 call sites');
  assert.ok(!/if not args\.no_watch:\s*\n\s*watch_pages/.test(src), 'a call site still skips the watch when --no-watch is given');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
