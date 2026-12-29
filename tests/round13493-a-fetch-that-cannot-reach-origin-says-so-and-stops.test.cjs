// Round 13493 (w3-storage, tooling): a git fetch that cannot reach origin says so in seconds, and the runner skips it.
//
// round13476 put a clock on the API call. The allocator's git fetch was left without one, so on a box that cannot reach
// origin the child sat there, printed nothing, and the harness killed it at its wall - the same signature from the other
// door. The traceback of round11144 under a blackholed network named it: python3 /tmp/ledger-*.py -> git fetch -q origin.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const BLACKHOLE = 'http://10.255.255.1:9';

// A repository whose origin cannot be reached. Nothing here touches the real refs: no claim, no number, no remote.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitfetch-'));
execFileSync('git', ['init', '-q'], { cwd: dir });
execFileSync('git', ['remote', 'add', 'origin', 'https://10.255.255.1:9/nothing.git'], { cwd: dir });

const file = path.join(os.tmpdir(), 'gitfetch-' + process.pid + '.py');
fs.writeFileSync(file, 'import sys\nsys.path.insert(0, "scripts")\nimport land\nland.git_fetch(' + JSON.stringify(dir) + ', "origin")\n');

const started = Date.now();
let out = '';
let code = 0;
try {
  out = execFileSync('python3', [file], {
    cwd: root, encoding: 'utf8', stdio: 'pipe',
    env: Object.assign({}, process.env, {
      https_proxy: BLACKHOLE, http_proxy: BLACKHOLE, VP_API_TIMEOUT: '3',
    }),
  });
} catch (e) {
  code = e.status === undefined || e.status === null ? -1 : e.status;
  out = String(e.stdout || '') + String(e.stderr || '');
}
const seconds = (Date.now() - started) / 1000;

assert.notEqual(code, 0, 'a fetch that cannot reach origin stops the call rather than returning: ' + JSON.stringify(out.slice(-400)));
assert.match(out, /the GitHub API could not be reached/,
  'and it says so in the sentence the runner already recognises: ' + JSON.stringify(out.slice(-400)));
assert.ok(seconds < 30, 'and it stops in seconds rather than at the wall: ' + seconds.toFixed(1) + ' s');

// The runner turns that sentence into a skip with its reason - the same path the API refusal takes.
const runner = fs.readFileSync(path.join(root, 'scripts', 'ci-regressions.py'), 'utf8');
const at = runner.indexOf('ENVIRONMENT_SKIPS = [');
assert.ok(at > 0, 'the runner has an environment skip list');
assert.match(runner.slice(at, runner.indexOf(']', at)), /the GitHub API could not be reached/,
  'the runner recognises the sentence this fetch prints');

fs.rmSync(dir, { recursive: true, force: true });
console.log('round 13493: a fetch that cannot reach origin stops in ' + seconds.toFixed(1) + ' s with the sentence the runner skips on');
