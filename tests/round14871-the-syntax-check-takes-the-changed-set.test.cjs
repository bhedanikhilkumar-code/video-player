// GUARD-BUDGET: 60 s - three runs of scripts/check-test-syntax.cjs on this box at 2026-12-27 05:1x.
// Round 14871 (lane queue): the gate proves the syntax of the test files the round changed, not all 9488.
//
// Measured on the tip (2026-12-27): scripts/check-test-syntax.cjs compiled every test file in the tree - about 0.9 s of
// the gate - on every round. A round changes a handful of them; the rest are main's, and main's CI proved them on the
// push that carried them. The script now takes the list of changed paths and, when it is given one, parses only the test
// files in it and says how many. Without a list it parses the whole tree, which is what CI runs.
//
// The guard holds both halves: with a list it parses exactly those files and still catches a broken one, and without a
// list it parses everything, so the scoped path cannot quietly become the only path.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'check-test-syntax.cjs');

const run = (args, env) => {
  try {
    return { code: 0, out: execFileSync(process.execPath, [script, ...args], { cwd: root, encoding: 'utf8', env: { ...process.env, ...(env || {}) }, stdio: ['ignore', 'pipe', 'pipe'] }) };
  } catch (e) { return { code: e.status || 1, out: (e.stdout || '') + (e.stderr || '') }; }
};

// 1. the whole tree, as CI runs it
const all = run([]);
assert.equal(all.code, 0, 'the whole tree parses: ' + all.out.slice(-300));
const m = /all (\d+) test files parse/.exec(all.out);
assert.ok(m && Number(m[1]) > 1000, 'and it says how many it parsed: ' + all.out.trim());

// 2. a changed list: exactly those files, and it says so
const one = path.join(os.tmpdir(), 'changed-' + process.pid + '.txt');
fs.writeFileSync(one, 'tests/round11000-example.test.cjs\ndocs/lane-notes/queue.md\nscripts/ci-static.test.cjs\n');
const scoped = run(['--changed-file', one]);
assert.equal(scoped.code, 0, 'a list with no test file in it parses nothing and passes: ' + scoped.out.slice(-300));
assert.match(scoped.out, /0 of 0 test file/, 'and says it checked none: ' + scoped.out.trim());

// 3. a broken test file named in the list is still caught, by name
const bad = path.join(root, 'tests', 'zz-guard-scope-probe.test.cjs');
fs.writeFileSync(bad, 'function broken( {\n');
try {
  const list2 = path.join(os.tmpdir(), 'changed2-' + process.pid + '.txt');
  fs.writeFileSync(list2, 'tests/zz-guard-scope-probe.test.cjs\n');
  const caught = run(['--changed-file', list2]);
  assert.notEqual(caught.code, 0, 'a broken test file in the list fails: ' + caught.out.slice(-300));
  assert.match(caught.out, /zz-guard-scope-probe\.test\.cjs/, 'and is named: ' + caught.out.slice(-300));
} finally {
  fs.unlinkSync(bad);
  fs.unlinkSync(one);
}

console.log('ok - whole tree ' + m[1] + ' files; a list checks only what it names');
