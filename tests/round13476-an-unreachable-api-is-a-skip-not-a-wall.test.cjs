// Round 13476 (w3-storage, tooling): an API this box cannot reach stops the call in seconds and is a skip with a reason.
//
// Eight guards died at the harness wall with nothing in their log - "Test exceeded 120 seconds." and no other line - because
// land.py's api() waited 120 s on a socket, which is the same number scripts/ci-regressions.py kills a test at. The wall won
// every time, and a red that says nothing about the code is how a real one gets missed. Two of those guards spawn the real
// land.py with no stub at all, so the fix belongs in api() rather than in eight test files.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');
// A proxy that blackholes every connection: the API cannot be reached, and nothing else about the box changes.
const BLACKHOLE = 'http://10.255.255.1:9';

const py = (body, extra) => {
  const file = path.join(os.tmpdir(), 'apiskip-' + process.pid + '-' + body.length + '.py');
  fs.writeFileSync(file, 'import sys\nsys.path.insert(0, "scripts")\nimport land\n' + body + '\n');
  const started = Date.now();
  let out = '';
  let code = 0;
  try {
    out = execFileSync('python3', [file], {
      cwd: root, encoding: 'utf8', stdio: 'pipe',
      env: Object.assign({}, process.env, { https_proxy: BLACKHOLE, http_proxy: BLACKHOLE, VP_API_TIMEOUT: '5' }, extra || {}),
    });
  } catch (e) {
    code = e.status === undefined || e.status === null ? -1 : e.status;
    out = String(e.stdout || '') + String(e.stderr || '');
  }
  return { code, out, seconds: (Date.now() - started) / 1000 };
};

// The timeout is a constant a test can set, rather than a number baked into the call.
const configured = py('print(land.API_TIMEOUT)', { VP_API_TIMEOUT: '5' });
assert.equal(configured.out.trim(), '5', 'the socket timeout comes from the constant: ' + JSON.stringify(configured.out.trim()));

// An unreachable API stops the call, in seconds, with a sentence rather than at the two-minute wall.
const unreachable = py('land.api("GET", "/rate_limit", tok="a-token-that-never-gets-there")');
assert.notEqual(unreachable.code, 0, 'an unreachable API stops the call rather than returning something: ' + JSON.stringify(unreachable.out.slice(-400)));
assert.match(unreachable.out, /the GitHub API could not be reached/,
  'and it says so in a sentence: ' + JSON.stringify(unreachable.out.slice(-400)));
assert.ok(unreachable.seconds < 60,
  'and it stops in seconds rather than sitting on the wall: ' + unreachable.seconds.toFixed(1) + ' s');

// That sentence is what the runner turns into a skip, with its own reason - the same path 13332 built for the token.
const runner = fs.readFileSync(path.join(root, 'scripts', 'ci-regressions.py'), 'utf8');
const at = runner.indexOf('ENVIRONMENT_SKIPS = [');
assert.ok(at > 0, 'the runner has an environment skip list');
const block = runner.slice(at, runner.indexOf(']', at));
assert.match(block, /the GitHub API could not be reached/,
  'the runner recognises the sentence land.py prints: ' + JSON.stringify(block.slice(-400)));
assert.match(block, /could not be reached from this runner/,
  'and the skip carries a reason rather than an empty string: ' + JSON.stringify(block.slice(-400)));
assert.match(runner, /'status': 'skip'/,
  'a skip is recorded as its own outcome');
assert.match(runner, /skipped\).*scripts passed/s,
  'and the summary counts skipped separately from passed');

console.log('round 13476: an unreachable API stops in seconds with a sentence, and the runner counts that as a skip with a reason');
