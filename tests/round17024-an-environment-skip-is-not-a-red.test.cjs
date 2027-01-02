// GUARD-BUDGET: 40 s - a two-file fixture repo, one spread run over it, no browser.
// Round 17024 (w5), from the w2 red list: a guard that stops because this box cannot supply what it needs is a skip
// with a reason, not a red. Measured on the tip: the spread over a guard printing "flask is not loadable ..." counted it
// in the red column and said CHECK PRODUCT, so a lane read fourteen environment failures as stale pins or product drift.
// The four sentences are the ones the runner already reads as skips (scripts/ci-regressions.py, ENVIRONMENT_SKIPS).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spread-env-'));
fs.mkdirSync(path.join(dir, 'scripts'));
fs.mkdirSync(path.join(dir, 'tests'));
fs.copyFileSync(path.join(ROOT, 'scripts', 'guard-spread.sh'), path.join(dir, 'scripts', 'guard-spread.sh'));
fs.writeFileSync(path.join(dir, 'tests', 'a-flask-guard.test.cjs'),
  "console.log(\"flask is not loadable on this box (No module named 'flask'), so the download queue cannot be driven here\");\nprocess.exit(1);\n");
fs.writeFileSync(path.join(dir, 'tests', 'a-green-guard.test.cjs'), "console.log('ok');\nprocess.exit(0);\n");
const git = (...a) => spawnSync('git', a, { cwd: dir, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'guard@example.invalid');
git('config', 'user.name', 'guard');
git('add', '-A');
git('commit', '-qm', 'two guards');

const r = spawnSync('sh', ['scripts/guard-spread.sh', '2', '--unit', '--all'], { cwd: dir, encoding: 'utf8', timeout: 30000 });
const out = (r.stdout || '') + (r.stderr || '');
assert.equal(r.status, 0, 'the spread ran: ' + out.slice(0, 400));
assert.match(out, /SKIP\s+tests\/a-flask-guard\.test\.cjs/, 'the flask guard is a skip, not a red: ' + out);
assert.match(out, /flask is not installed here/, 'and the skip carries its reason: ' + out);
assert.match(out, /PASS\s+tests\/a-green-guard\.test\.cjs/, 'the green guard still passes: ' + out);
assert.match(out, /1 passed, 0 red/, 'the skip is not counted as red: ' + out);
assert.match(out, /1 environment skip\(s\)/, 'and the summary counts it: ' + out);
assert.doesNotMatch(out, /CHECK PRODUCT|STALE PIN/, 'nothing was called a stale pin or product drift: ' + out);
console.log('PASS an-environment-skip-is-not-a-red: the flask guard is a skip with its reason, the green one still passes');
