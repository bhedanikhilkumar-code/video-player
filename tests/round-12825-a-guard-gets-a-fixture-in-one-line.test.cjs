// Round 12825 (w16): a guard that drives land.py gets a repository and a stub in one line.
//
// The point of this guard is not the helper's implementation, it is the three properties a lane relies on when it writes
// `const fx = fixtureRepo();` and stops thinking: the fixture is a real repository that is not this one, the environment
// it hands back cannot reach GitHub, and a probe that would push shows up in fx.pushed() rather than on the remote.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const { fixtureRepo, ROOT } = require('./fixture-repo.cjs');

const fx = fixtureRepo();
const branchesBefore = fx.rootBranches();

// 1. one line gives a repository of its own, standing on origin/main, not on this checkout
assert.notStrictEqual(fx.dir, ROOT, 'the fixture is not this repo');
assert.strictEqual(execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: fx.dir, encoding: 'utf8' }).trim(), fx.dir,
  'the fixture is a repository in its own right');
assert.strictEqual(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: fx.dir, encoding: 'utf8' }).trim(), fx.head,
  'and it stands on origin/main, not on whatever this lane has checked out');
assert.strictEqual(execFileSync('git', ['rev-parse', 'origin/main'], { cwd: fx.dir, encoding: 'utf8' }).trim(), fx.head,
  'with origin/main of its own, so a landing there has a tip to compare against');
assert.ok(fs.existsSync(path.join(fx.dir, 'scripts', 'land.py')), 'and the tree the landing needs is checked out in it');

// 2. the environment cannot reach GitHub: the stub is the door, and a call through it is recorded
assert.strictEqual(fx.env.VP_LAND_API_STUB, path.join(ROOT, 'tests', 'fixtures', 'land-api-stub.py'),
  'the fixture sets VP_LAND_API_STUB, which is the only thing that keeps api() off the network');
assert.deepStrictEqual(fx.calls(), [], 'nothing has been called yet');
execFileSync('python3', ['-c', [
  'import importlib.util',
  'spec = importlib.util.spec_from_file_location("land", ' + JSON.stringify(path.join(fx.dir, 'scripts', 'land.py')) + ')',
  'm = importlib.util.module_from_spec(spec)',
  'spec.loader.exec_module(m)',
  'm.api("POST", "/repos/x/y/git/refs", {"ref": "refs/heads/probe", "sha": "a" * 40}, tok=m.token())',
].join('\n')], { cwd: fx.dir, encoding: 'utf8', env: fx.env });
assert.strictEqual(fx.calls().length, 1, 'a call land.py makes is recorded by the stub rather than sent');
assert.strictEqual(fx.pushed().length, 1, 'and a refs create is visible to the guard that wants to assert it never happened');

// 3. fx.run() drives land.py in the fixture, so a refusal is the only thing a probe can hit here. The three message
// files carry a round line: land.py refuses an empty message file before it reads --files, and a probe that stops at that
// refusal is testing the wrong thing - the same way round 8494 spent months red for a reason that had nothing to do with
// bundles.
const msg = path.join(fx.work, 'm.txt');
const title = path.join(fx.work, 't.txt');
const body = path.join(fx.work, 'b.txt');
fs.writeFileSync(msg, 'Round 9999 (w4): a probe bundle round\n');
fs.writeFileSync(title, 'Round 9999 (w4): a probe bundle round\n');
fs.writeFileSync(body, 'A probe body.\n');
const refused = fx.run(['--branch', 'probe-bundle-round', '--base', fx.head, '--files', 'index.html',
  '--message-file', msg, '--title-file', title, '--body-file', body]);
assert.notStrictEqual(refused.status, 0, 'a bundle round with no --prep is refused: ' + refused.stdout + refused.stderr);
assert.match(String(refused.stdout) + String(refused.stderr), /must pass --prep/, 'and the refusal is the bundle one');
assert.strictEqual(fx.rootBranches(), branchesBefore, 'and this repo is untouched: no branch appeared in it');

// 4. the fixture goes away on its own, and cleanup() is safe to call twice
const work = fx.work;
fx.cleanup();
fx.cleanup();
assert.strictEqual(fs.existsSync(work), false, 'the fixture is gone after cleanup, and calling it twice is not an error');

console.log('round 12825: fixtureRepo() gives a guard a repository of its own and a stub for the network in one line, '
  + 'land.py runs in it, a push is visible to the guard rather than sent, and this repo is untouched');
