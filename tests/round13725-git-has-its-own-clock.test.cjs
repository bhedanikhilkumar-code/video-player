// Round 13725 (w4): a git call that runs out of time is a sentence with an exit code, and it has its own clock.
//
// w20 lost two landings here, both after their gate and sample: git fetch reused API_TIMEOUT (20 s, set for API calls), timed out
// on a clone carrying every branch, and the TimeoutExpired reached the top of the landing as a Python traceback with nothing
// committed. This drives run_main() - the entry point's own top level - with a real TimeoutExpired, drives git_fetch against a git
// that never answers, and proves the two clocks are separate.
// GUARD-BUDGET: 40 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');

const realGit = spawnSync('sh', ['-c', 'command -v git'], { encoding: 'utf8' }).stdout.trim();
const shimDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-gitshim-'));
const shim = path.join(shimDir, 'git');
fs.writeFileSync(shim, '#!/bin/sh\nfor a in "$@"; do\n  if [ "$a" = "fetch" ]; then sleep 30; exit 0; fi\ndone\nexec ' + realGit + ' "$@"\n');
fs.chmodSync(shim, 0o755);

const probe = `
import contextlib, importlib.util, io, json, os, subprocess, sys
os.environ['VP_GIT_TIMEOUT'] = '1'
os.environ['VP_API_TIMEOUT'] = '20'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
root = ${JSON.stringify(root)}
r = {}

r['git_timeout'] = m.GIT_TIMEOUT
r['api_timeout'] = m.API_TIMEOUT
seen = {}
real_run = subprocess.run
def capture(*a, **k):
    seen['timeout'] = k.get('timeout')
    return subprocess.CompletedProcess(a[0] if a else [], 0, '', '')
m.subprocess.run = capture
m.git_fetch(root, 'origin')
m.subprocess.run = real_run
r['fetch_default_timeout'] = seen.get('timeout')

buf = io.StringIO()
raised = None
with contextlib.redirect_stderr(buf):
    try:
        m.git_fetch(root, 'origin', '--prune')
    except subprocess.TimeoutExpired:
        raised = True
r['fetch_raised'] = raised
r['fetch_sentence'] = buf.getvalue().strip()

def raising():
    raise subprocess.TimeoutExpired(['git', 'fetch', '-q', 'origin'], 90)
def fine():
    return None
def drive(fn):
    m.main = fn
    buf = io.StringIO()
    code = 0
    with contextlib.redirect_stderr(buf):
        try:
            m.run_main()
        except SystemExit as e:
            code = e.code
    return code, buf.getvalue()
r['timeout_code'], r['timeout_out'] = drive(raising)
r['ok_code'], r['ok_out'] = drive(fine)
print('PROBE' + json.dumps(r))
`;
const r = spawnSync('python3', ['-c', probe], {
  cwd: root, encoding: 'utf8',
  env: { ...process.env, PATH: shimDir + ':' + process.env.PATH },
});
const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 900));
const c = JSON.parse(line.slice(5));

assert.equal(c.ok_code, 0, 'a normal landing did not return cleanly: ' + c.ok_code);
assert.equal(c.ok_out.trim(), '', 'a normal landing printed a timeout sentence: ' + c.ok_out);
assert.notEqual(c.git_timeout, c.api_timeout, 'git still shares the API clock: ' + c.git_timeout + ' / ' + c.api_timeout);
assert.equal(c.fetch_default_timeout, c.git_timeout, 'git fetch does not default to the git clock: ' + c.fetch_default_timeout);
assert.equal(c.fetch_raised, true, 'a git that never answers did not raise TimeoutExpired');
assert.match(c.fetch_sentence, /could not be reached/, 'the fetch failure printed no sentence: ' + c.fetch_sentence);
assert.equal(c.timeout_code, 11, 'the entry point did not exit 11 on a timeout: ' + c.timeout_code);
assert.match(c.timeout_out, /did not answer in 90 s/, 'the entry point printed no timeout sentence: ' + c.timeout_out);
assert.match(c.timeout_out, /nothing was committed and nothing was pushed/, 'the sentence does not say the state: ' + c.timeout_out);
assert.doesNotMatch(c.timeout_out, /Traceback/, 'the entry point still prints a traceback: ' + c.timeout_out);

console.log('PASS a fetch that never answers aborts with a sentence and exit 11, git has its own clock, and a normal landing is untouched');
