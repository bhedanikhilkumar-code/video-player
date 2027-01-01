// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w4's four smoke deaths in twelve attempts.
//
// "SMOKE-FAIL goto: page.goto: Timeout 45000ms exceeded" on a box with twenty lanes and a load average of 6.4 is a measurement that did
// not happen, not a tree that does not load - and the landing charged it to the round and stopped. The clock must belong to the box: the
// guard takes it as a parameter, the landing retries once with a longer one, and a load that misses both is reported as NOT MEASURED.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

// 1. The page clock is a parameter the caller sets, not a constant inside the guard.
const smoke = fs.readFileSync(path.join(root, 'scripts', 'smoke-load.cjs'), 'utf8');
assert.match(smoke, /const gotoTimeout = Number\(\(argv\[argv\.indexOf\('--timeout'\) \+ 1\]/,
  'the load guard must take its page clock from --timeout; a fixed 45 s expires on a loaded box while the page is still coming up');
assert.match(smoke, /timeout: gotoTimeout \}/,
  'and that clock must be the one page.goto is given, or the parameter changes nothing');

// 2. The landing retries once with a longer clock, and the second clock is longer than the first.
const probe = `
import importlib.util, subprocess
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
assert hasattr(m, 'smoke_load_timed_out'), 'the landing must be able to tell a load that missed its clock from a page that broke'
assert m.smoke_load_timed_out(subprocess.CompletedProcess(args=[], returncode=1,
    stdout='SMOKE-FAIL goto: page.goto: Timeout 45000ms exceeded', stderr='')), 'a goto timeout is a measurement that did not happen'
assert not m.smoke_load_timed_out(subprocess.CompletedProcess(args=[], returncode=1,
    stdout='SMOKE-FAIL pageerror: x is not defined', stderr='')), 'a page error is about the tree and must stay a failure'
assert m.SMOKE_GOTO_RETRY_MS > m.SMOKE_GOTO_TIMEOUT_MS, 'the retry must give the page more time than the first attempt'
calls = []
def fake(root, env, goto_ms, timeout):
    calls.append(goto_ms)
    return subprocess.CompletedProcess(args=[], returncode=1,
        stdout='SMOKE-FAIL goto: page.goto: Timeout %dms exceeded' % goto_ms, stderr=''), None
m._smoke_load_once = fake
got, hang = m.run_smoke_load('.', {})
assert calls == [m.SMOKE_GOTO_TIMEOUT_MS, m.SMOKE_GOTO_RETRY_MS], 'both clocks must be tried, in order, before anything is concluded: %r' % (calls,)
assert got is not None and got.returncode == 0, 'a load that missed both clocks must not fail the round'
assert 'not measured' in got.stdout, 'and it must say so in those words: %r' % got.stdout
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 45000 });
assert.match(out, /ok/, 'the probe must complete');

console.log('ok - the load clock belongs to the box, and a load that misses it is not measured');
