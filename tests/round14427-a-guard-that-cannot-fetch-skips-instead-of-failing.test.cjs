// Round W13FNUM (w13): round11608 failed inside the guard pool at 4.2 s with "Command failed: git fetch -q origin" and
// passes alone. Under load several guards fetch the same repository at once, the fetch exits non-zero, and the guard
// threw - so a busy box stopped landings for a reason that was never about the landing. A fetch this box could not
// complete is now a skip with its reason, the same as a fetch that never answered.
//
// The proof is the pool's own condition: four copies of that guard at once. Every one must end at status 0 - a pass or a
// skip - and none may end in the throw that was reported as a red.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const GUARD = path.join(root, 'tests', 'round11608-a-free-round-never-waits-for-the-lock.test.cjs');
assert.ok(fs.existsSync(GUARD), 'the guard under test is there: ' + GUARD);

const source = fs.readFileSync(GUARD, 'utf8');
assert.match(source, /this box could not fetch origin/,
  'the guard names the fetch it could not complete instead of throwing it');
assert.match(source, /args\[0\] === 'fetch'/, 'and the skip is about a fetch, not about every git command');

function runOne() {
  return new Promise((resolve) => {
    const child = spawn('node', [GUARD], { cwd: root, env: process.env });
    let out = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { out += d; });
    child.on('exit', (code) => resolve({ code, out }));
  });
}

Promise.all([1, 2, 3, 4].map(runOne)).then((runs) => {
  const bad = runs.filter((r) => r.code !== 0);
  assert.equal(bad.length, 0, 'four copies of the guard at once, and none fails on the box: ' +
    JSON.stringify(bad.map((r) => ({ code: r.code, tail: r.out.trim().split('\n').slice(-2).join(' | ') }))));
  console.log('ok: four copies of round11608 at once all end at status 0 - a pass or a skip, never the fetch throw');
}).catch((e) => { console.error(e); process.exit(1); });
