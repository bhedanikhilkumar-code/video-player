// Round 13938 (w19): the tool that writes a guard's budget can measure a guard that uses the round538 harness.
//
// Measured before this round: `python3 scripts/guard-budget.py tests/round11246-...browser.cjs` refused in 0.1 s with
// "failed in 0.1 s, and a failing guard is not a budget question", because it ran the guard with cwd=tests and the
// harness refuses a directory with no index.html. Every harness guard - nearly every browser guard in the tree - was
// therefore unmeasurable by the one tool built to give it a budget.
//
// The subject here is tests/fixtures/harness-root-probe.cjs: one require of the harness and one line of output, no
// browser, no bundle, no page. It cannot rot when a bundle is renamed, and it measures the tool's working directory
// and nothing else.
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const subject = 'tests/fixtures/harness-root-probe.cjs';
assert.ok(fs.existsSync(path.join(root, subject)), 'the fixture this measures exists: ' + subject);

let out = '';
try {
  out = execFileSync('python3', ['scripts/guard-budget.py', subject], {
    cwd: root,
    encoding: 'utf8',
    timeout: 120000,
    env: Object.assign({}, process.env, { VP_SUBREAPER: '0' })
  });
} catch (e) {
  assert.fail('the budget tool refused the harness fixture instead of measuring it, so a harness guard cannot be measured at all: ' + String((e && (e.stdout || e.message)) || e).slice(0, 300));
}

assert.ok(!/failed in/.test(out), 'the tool measured the fixture instead of refusing it: ' + JSON.stringify(out.slice(-400)));
assert.ok(/OK\s+/.test(out), 'the tool reported a measurement: ' + JSON.stringify(out.slice(-400)));
assert.ok(/measured/.test(out), 'and it says what it measured: ' + JSON.stringify(out.slice(-400)));
console.log('PASS guard-budget-tool ' + out.trim().split('\n').slice(-1)[0]);
