// Round 13502 (w3-storage, tooling): a killed fetch kills the git helper by the URL it names, not by the group it was born in.
//
// A timed-out `git fetch origin` leaves `git remote-https` and `git-remote-https` behind, reparented to init, out of reach of
// a killpg on the fetch's own group - measured: they survived a SIGKILL to the group. What works is killing by what the
// process is: the remote's URL is resolved from config (no network) and every pid whose command line carries it is killed.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
const BLACKHOLE = 'http://10.255.255.1:9';
const URL = 'https://10.255.255.1:9/nothing.git';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'killby-'));
execFileSync('git', ['init', '-q'], { cwd: dir });
// The remote is written into the config directly: this guard must not add or change a remote anywhere else, and a repo of
// its own is the only place it is allowed to name one.
const cfg = path.join(dir, '.git', 'config');
fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8') +
  '[remote "origin"]\n\turl = ' + URL + '\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n');

const matching = () => {
  const out = execFileSync('bash', ['-c', "ps -eo pid=,args= | grep '[n]othing.git' || true"], { encoding: 'utf8' });
  return out.split('\n').map((l) => l.trim().split(/\s+/)[0]).filter(Boolean);
};

const before = new Set(matching());
const file = path.join(os.tmpdir(), 'killby-' + process.pid + '.py');
fs.writeFileSync(file, 'import sys\nsys.path.insert(0, "scripts")\nimport land\nland.git_fetch(' +
  JSON.stringify(dir) + ', "origin")\n');

const started = Date.now();
let out = '';
let code = 0;
try {
  out = execFileSync('python3', [file], {
    cwd: root, encoding: 'utf8', stdio: 'pipe',
    // Round 14126 (w4): round 13725 gave the fetch a clock of its own (VP_GIT_TIMEOUT, 90 s) and left the API's to
    // the API. This guard set only VP_API_TIMEOUT, so the fetch it drives waited its full 90 s while the guard asserted
    // "under 20" - a red that measured the guard's own configuration. The clock it measures is the clock it sets.
    env: Object.assign({}, process.env, { https_proxy: BLACKHOLE, http_proxy: BLACKHOLE, VP_API_TIMEOUT: '2',
                                          VP_GIT_TIMEOUT: '2' }),
  });
} catch (e) {
  code = e.status === undefined || e.status === null ? -1 : e.status;
  out = String(e.stdout || '') + String(e.stderr || '');
}
const seconds = (Date.now() - started) / 1000;
assert.notEqual(code, 0, 'the fetch that cannot reach origin stops: ' + JSON.stringify(out.slice(-300)));
assert.ok(seconds < 20, 'on its own clock rather than at a wall: ' + seconds.toFixed(1) + ' s');

// The helper is named by the URL it carries, so this is the same question however git forked it.
const leaked = matching().filter((pid) => !before.has(pid));
assert.deepEqual(leaked, [], 'a killed fetch leaves no helper holding the connection: ' + JSON.stringify(leaked));

fs.rmSync(dir, { recursive: true, force: true });
console.log('round 13502: the fetch stops in ' + seconds.toFixed(1) + ' s and leaves no helper behind');
