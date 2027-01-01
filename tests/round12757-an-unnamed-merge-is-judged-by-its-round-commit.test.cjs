// GUARD-NEEDS-LANDING: it asks the ledger about a merge, and that check needs origin/main through the API
// GUARD-BUDGET: 60 s - this guard builds a fixture repository, drives land.py's refusal and the post-merge audit, and
// finishes in about 3 s on the patched tree; on the base the refusal case is killed at its 20 s timeout, which is the red.
//
// Round 12757 (w4): a landing that names no round number is refused, and the audit counts landings rather than named rounds.
//
// w2's 12721 landed at 12:27 with no row in rounds/NUMBERS.md, and the audit's last line before LANDED was "every round
// that landed since 2026-12-17 has a row (288 checked)". Both halves are one conditional: land.py derives the number from
// the title and message, and `if _number:` gates the claim check, the ledger row and the row put back after a prep - so a
// landing with no number in its words lands unchecked and unrecorded, and the audit, which finds landings by their
// subjects, cannot see it either. 12721's merge and its commit carry no round number anywhere; I grepped the whole merge
// message for it and got zero.
//
// Both cases run against a fixture repository and neither spends a REST call.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'numberless-'));

const git = (...a) => spawnSync('git', a, { cwd: tmp, encoding: 'utf8' });

// a fixture repository: one landed round with a row, and one merge that names no round at all
git('init', '-q');
git('config', 'user.email', 'probe@example.invalid');
git('config', 'user.name', 'probe');
fs.mkdirSync(path.join(tmp, 'rounds'), { recursive: true });
fs.mkdirSync(path.join(tmp, 'docs'), { recursive: true });
const today = new Date().toISOString().slice(0, 10);
fs.writeFileSync(path.join(tmp, 'rounds', 'NUMBERS.md'),
  '| number | lane | date | round |\n| --- | --- | --- | --- |\n' +
  '| 12700 | w4 | ' + today + ' | Round 12700 (w4): a row that is there |\n');
fs.writeFileSync(path.join(tmp, 'docs', 'x.md'), 'x\n');
git('add', '-A');
git('commit', '-q', '-m', 'Round 12700 (w4): a row that is there');
git('checkout', '-q', '-b', 'side');
fs.writeFileSync(path.join(tmp, 'docs', 'y.md'), 'y\n');
git('add', '-A');
git('commit', '-q', '-m', 'A landing that names no round number at all');
git('checkout', '-q', 'master');
git('merge', '-q', '--no-ff', 'side', '-m', 'Merge pull request: A landing that names no round number at all');
git('update-ref', 'refs/remotes/origin/main', 'HEAD');

// 1. the refusal: a landing whose title and message carry no round number stops before the gate, and says what to change
const title = path.join(tmp, 't.txt');
const message = path.join(tmp, 'm.txt');
fs.writeFileSync(title, 'A landing that names no round number at all\n');
fs.writeFileSync(message, 'A landing that names no round number at all\n\nbody\n');
const refused = spawnSync('python3', [LAND, '--branch', 'w4/numberless', '--base', 'HEAD',
  '--title-file', title, '--message-file', message, '--body-file', message,
  '--files', 'docs/x.md', '--no-prep', '--lane', 'w4', '--repo-dir', tmp], {
  cwd: ROOT, encoding: 'utf8', timeout: 20000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1', VP_LAND_REEXEC: '1' }),
});
const said = String(refused.stdout || '') + String(refused.stderr || '');
assert.notEqual(refused.status, 0, 'a landing with no round number must not proceed');
assert.ok(/names no round number/.test(said), 'the refusal must say the landing names no round number, got: ' + said.slice(-400));
assert.ok(said.includes(title), 'the refusal must name the title file, got: ' + said.slice(-400));

// 2. the audit: a merge that names no round is a landing the record cannot see, and it is reported rather than skipped
const DRIVER = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
print('RESULT ' + json.dumps(land.report_ledger_gaps(${JSON.stringify(tmp)})))
`;
const audit = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 30000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const auditOut = String(audit.stdout || '') + String(audit.stderr || '');
assert.ok(/name no round number at all/.test(auditOut),
  'the audit must report the unnumbered merge, got: ' + auditOut.slice(-400));
assert.ok(/every round that landed since .* has a row/.test(auditOut) === false,
  'the audit must not say every round has a row when a landing has no number, got: ' + auditOut.slice(-400));
const line = auditOut.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
const missing = JSON.parse(line.slice('RESULT '.length));
assert.ok(Array.isArray(missing) && missing.length > 0 && missing.some((m) => String(m).startsWith('unnamed:')),
  'the audit must return the unnamed landing as a hole, got ' + JSON.stringify(missing));


// 3. a merge whose subject is plainer than its round commit is NAMED, not unnamed: the number is on the second parent
const named = fs.mkdtempSync(path.join(os.tmpdir(), 'named-'));
const g2 = (...a) => spawnSync('git', a, { cwd: named, encoding: 'utf8' });
g2('init', '-q'); g2('config', 'user.email', 'probe@example.invalid'); g2('config', 'user.name', 'probe');
fs.mkdirSync(path.join(named, 'rounds'), { recursive: true });
fs.writeFileSync(path.join(named, 'rounds', 'NUMBERS.md'),
  '| number | lane | date | round |\n| --- | --- | --- | --- |\n| 12700 | w4 | ' + today + ' | Round 12700 (w4): a row |\n'
  + '| 12760 | w11 | ' + today + ' | Round 12760 (worker 11): the number is on the round commit |\n');
g2('add', '-A'); g2('commit', '-q', '-m', 'Round 12700 (w4): a row');
g2('checkout', '-q', '-b', 'side');
fs.writeFileSync(path.join(named, 'z.md'), 'z\n'); g2('add', '-A');
g2('commit', '-q', '-m', 'Round 12760 (worker 11): the number is on the round commit');
g2('checkout', '-q', 'master');
g2('merge', '-q', '--no-ff', 'side', '-m', 'Merge pull request: the number is on the round commit');
g2('update-ref', 'refs/remotes/origin/main', 'HEAD');
const DRIVER2 = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
print('RESULT ' + json.dumps(land.report_ledger_gaps(${JSON.stringify(named)})))
`;
const namedRun = spawnSync('python3', ['-c', DRIVER2], {
  cwd: ROOT, encoding: 'utf8', timeout: 30000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const namedOut = String(namedRun.stdout || '') + String(namedRun.stderr || '');
assert.ok(/name no round number at all/.test(namedOut) === false,
  'a merge whose round commit names the round must not be called unnamed, got: ' + namedOut.slice(-400));
const namedLine = namedOut.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.deepEqual(JSON.parse(namedLine.slice('RESULT '.length)), [],
  'and it must not return a hole for it');
fs.rmSync(named, { recursive: true, force: true });

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round 12757: a landing that names no round number is refused, and the audit reports an unnamed merge as a hole');
