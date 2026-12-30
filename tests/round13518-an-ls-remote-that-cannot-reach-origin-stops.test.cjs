// Round 13518 (w3-storage, tooling): an ls-remote that cannot reach origin stops in seconds with the sentence the runner skips on.
//
// The fetch got its clock in 13493 and the guards' own git questions got one in 13506/13510/13512, but land.py still asked
// `git ls-remote` three times with no clock. round11613's child chain ends in exactly that call, and on a box that cannot reach
// origin it waits for ever: node -> node -> python -> git ls-remote origin refs/heads/round-that-died-xyz.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const BLACKHOLE = 'http://10.255.255.1:9';
const URL = 'https://10.255.255.1:9/nothing.git';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lsremote-'));
execFileSync('git', ['init', '-q'], { cwd: dir });
const cfg = path.join(dir, '.git', 'config');
fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8') +
  '[remote "origin"]\n\turl = ' + URL + '\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n');

const file = path.join(os.tmpdir(), 'lsremote-' + process.pid + '.py');
fs.writeFileSync(file, 'import sys\nsys.path.insert(0, "scripts")\nimport land\nland.git_timed(' +
  JSON.stringify(dir) + ', ["ls-remote", "origin", "refs/heads/probe"])\n');

const started = Date.now();
let out = '';
let code = 0;
try {
  out = execFileSync('python3', [file], {
    cwd: root, encoding: 'utf8', stdio: 'pipe',
    env: Object.assign({}, process.env, { https_proxy: BLACKHOLE, http_proxy: BLACKHOLE, VP_API_TIMEOUT: '2' }),
  });
} catch (e) {
  code = e.status === undefined || e.status === null ? -1 : e.status;
  out = String(e.stdout || '') + String(e.stderr || '');
}
const seconds = (Date.now() - started) / 1000;
assert.notEqual(code, 0, 'an ls-remote that cannot reach origin stops the call: ' + JSON.stringify(out.slice(-300)));
assert.match(out, /the GitHub API could not be reached/, 'and says so in the sentence the runner knows: ' + JSON.stringify(out.slice(-300)));
assert.ok(seconds < 20, 'in seconds rather than at the wall: ' + seconds.toFixed(1) + ' s');

fs.rmSync(dir, { recursive: true, force: true });
console.log('round 13518: an ls-remote that cannot reach origin stops in ' + seconds.toFixed(1) + ' s with the sentence');
