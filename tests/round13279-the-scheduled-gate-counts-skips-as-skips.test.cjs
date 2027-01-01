// GUARD-BUDGET: 30 s - measured 1.4 s alone. It runs scripts/ci-regressions.py over a small fixture tree.
// Round 13279 (w4): the scheduled gate must count a script it could not run as SKIPPED, not as a pass and not as a failure.
// This drives the real scripts/ci-regressions.py over a fixture with one passing, one failing and one vault-reading script,
// and asserts what lands on disk in results.json, what the summary line says, and that the exit code is the failures' alone.
// It is shown failing first by the skip table emptied: the vault script then runs, fails, and the count calls it a failure.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'round13279-'));

function run(mutate, omit) {
  const skip = new Set(omit || []);
  fs.rmSync(tmp, { recursive: true, force: true });
  fs.mkdirSync(path.join(tmp, 'tests'), { recursive: true });
  if (!skip.has('a-passes.test.cjs')) fs.writeFileSync(path.join(tmp, 'tests', 'a-passes.test.cjs'), 'console.log("ok");\n');
  if (!skip.has('b-fails.test.cjs')) fs.writeFileSync(path.join(tmp, 'tests', 'b-fails.test.cjs'), 'process.exit(1);\n');
  if (!skip.has('c-vault.test.cjs')) fs.writeFileSync(path.join(tmp, 'tests', 'c-vault.test.cjs'),
    'const fs = require("node:fs");\nfs.readFileSync("/home/sandbox/.vault/token");\n');
  const script = path.join(tmp, 'ci-regressions.py');
  let src = fs.readFileSync(path.join(ROOT, 'scripts', 'ci-regressions.py'), 'utf8');
  if (mutate) src = mutate(src);
  fs.writeFileSync(script, src);
  let code = 0;
  let out = '';
  try {
    out = execFileSync('python3', [script, 'node', '--shard', '0', '--shards', '1'], { cwd: tmp, encoding: 'utf8' });
  } catch (e) {
    code = e.status;
    out = (e.stdout || '') + (e.stderr || '');
  }
  const results = JSON.parse(fs.readFileSync(path.join(tmp, 'test-results', 'node-0', 'results.json'), 'utf8'));
  return { code, out, results };
}

try {
  // 1. the hole, first: with the skip table emptied the vault script runs, fails, and is counted as a failure
  const emptied = run((src) => src.replace(/SKIP_ON_RUNNER = \[[\s\S]*?\n\]/, 'SKIP_ON_RUNNER = []'));
  const emptiedVault = emptied.results.find((r) => r.file.endsWith('c-vault.test.cjs'));
  assert.equal(emptiedVault.status, 'fail',
    'with no skip rule the vault script must run and fail - that is the hole this round closes: ' + JSON.stringify(emptiedVault));

  // 2. the skip: recorded as skipped, with its reason, and not counted as passed
  const real = run(null);
  const byFile = Object.fromEntries(real.results.map((r) => [path.basename(r.file), r]));
  assert.equal(byFile['a-passes.test.cjs'].status, 'pass', 'the passing script is a pass');
  assert.equal(byFile['b-fails.test.cjs'].status, 'fail', 'the failing script is a failure');
  assert.equal(byFile['c-vault.test.cjs'].status, 'skip',
    'the vault script is skipped, not run: ' + JSON.stringify(byFile['c-vault.test.cjs']));
  assert.match(byFile['c-vault.test.cjs'].reason || '', /vault token/,
    'the skip carries its reason: ' + JSON.stringify(byFile['c-vault.test.cjs']));
  assert.equal(byFile['c-vault.test.cjs'].exit_code, null, 'a skip has no exit code to read as a pass');

  // 3. the counts: three scripts, one passed, one failed, one skipped - and the exit code is the failure's alone
  assert.match(real.out, /1\/2 scripts passed; 1 failed; 1 skipped/,
    'the summary must say one passed of the two that ran, one failed and one skipped: ' + real.out.trim().split('\n').slice(-3).join(' | '));
  assert.equal(real.code, 1, 'a real failure still fails the shard');

  // 4. and a shard with no failure exits zero even when it skipped something
  const clean = run(null, ['b-fails.test.cjs']);
  assert.equal(clean.code, 0, 'a skip does not fail the shard: ' + clean.out.trim().split('\n').slice(-3).join(' | '));
  assert.match(clean.out, /1\/1 scripts passed; 0 failed; 1 skipped/, 'and the skip is still counted separately: ' + clean.out.trim().split('\n').slice(-3).join(' | '));

  console.log('ok the scheduled gate counts a skip as a skip: a vault-reading script is not run, carries its reason, is ' +
    'never counted as passed, and fails nothing');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
