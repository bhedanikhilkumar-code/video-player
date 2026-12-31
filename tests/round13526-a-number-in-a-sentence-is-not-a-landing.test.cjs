// GUARD-BUDGET: 60 s - one python driver and one fixture repository with a local origin, about 3 s.
//
// Round 13526 (w3), from main: the audit's number used to be matched ANYWHERE in a subject, so a commit that talks about a
// round was read as that round landing, and the sentence it prints - "every round that landed since <day> has a row" -
// was scoped by a commit count rather than by that day.
//
// Two subjects on main are prose and read as rounds: a sweep commit that quotes a guard's own message ("9017: 1 toast(s)
// not guarded by plOk7430d") and "round9692:" written with no space. Neither has a ledger row, so the moment the audit
// reads a wider window it prints both as holes that are not holes - and the window stays narrow partly because widening
// it prints them.
//
// The other half: a landing whose own subject names nothing still counts as the round its round commit names, so a merge
// with a plain subject is a round the record can check rather than a landing the audit never looks at.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const env = Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' });

const DRIVER = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
subjects = {
    'sweep_quotes_a_round': 'The sweep found the playlist save-toast guard red on main, failing inside its own claims: "9017: 1 toast(s) not guarded by plOk7430d". The',
    'lowercase_round': 'round9692: 8.7s to 3s - slice 40 characters, not the whole tail, and read inline rows only',
    'real_merge': 'Merge pull request: Round 13523 (w3-storage, tooling): the recipe says how to find a hang',
    'real_round': 'Round 13411: a declaration and a default answer different questions',
    'real_number_lane': '12672 (worker 8): a guard for the pad gestures',
}
print('RESULT ' + json.dumps({k: land.round_number_in(v) for k, v in subjects.items()}))
`;
const run = spawnSync('python3', ['-c', DRIVER], { cwd: ROOT, encoding: 'utf8', timeout: 60000, env });
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-600));
const r = JSON.parse(line.slice('RESULT '.length));
assert.equal(r.sweep_quotes_a_round, null,
  'a subject that QUOTES a round number is not that round landing, got ' + r.sweep_quotes_a_round);
assert.equal(r.lowercase_round, null,
  'a subject that starts with prose and a number is not a round landing, got ' + r.lowercase_round);
assert.equal(r.real_merge, '13523', 'a merge that names its round must still read, got ' + r.real_merge);
assert.equal(r.real_round, '13411', 'a round subject must still read, got ' + r.real_round);
assert.equal(r.real_number_lane, '12672', 'a number with a lane must still read, got ' + r.real_number_lane);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'landing-number-'));
const bare = path.join(tmp, 'origin.git');
const tree = path.join(tmp, 'tree');
const g = (cwd, ...a) => spawnSync('git', a, { cwd, encoding: 'utf8' });
const today = new Date().toISOString().slice(0, 10);
g(tmp, 'init', '-q', '--bare', bare);
fs.mkdirSync(tree, { recursive: true });
g(tree, 'init', '-q');
g(tree, 'config', 'user.email', 'probe@example.invalid');
g(tree, 'config', 'user.name', 'probe');
fs.mkdirSync(path.join(tree, 'rounds'), { recursive: true });
fs.writeFileSync(path.join(tree, 'rounds', 'NUMBERS.md'),
  '| number | lane | date | round |\n| --- | --- | --- | --- |\n' +
  '| 12700 | w3 | ' + today + ' | Round 12700 (w3): a row that is there |\n');
fs.writeFileSync(path.join(tree, 'a.md'), 'a\n');
g(tree, 'add', '-A');
g(tree, 'commit', '-q', '-m', 'Round 12700 (w3): a row that is there');
g(tree, 'checkout', '-q', '-b', 'side');
fs.writeFileSync(path.join(tree, 'b.md'), 'b\n');
g(tree, 'add', '-A');
g(tree, 'commit', '-q', '-m', 'Round 13999 (w3): the number lives on the round commit');
g(tree, 'checkout', '-q', 'master');
g(tree, 'merge', '-q', '--no-ff', 'side', '-m', 'Merge pull request: a landing whose subject names nothing');
g(tree, 'remote', 'add', 'origin', bare);
g(tree, 'push', '-q', 'origin', 'master:main');
const AUDIT = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
print('RESULT ' + json.dumps(land.report_ledger_gaps(${JSON.stringify(tree)})))
`;
const audit = spawnSync('python3', ['-c', AUDIT], { cwd: ROOT, encoding: 'utf8', timeout: 60000, env });
const auditOut = String(audit.stdout || '') + String(audit.stderr || '');
const auditLine = auditOut.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(auditLine, 'the audit should answer: ' + auditOut.slice(-600));
const missing = JSON.parse(auditLine.slice('RESULT '.length));
assert.ok(Array.isArray(missing) && missing.includes('13999'),
  'the round on the round commit must be counted as landed and reported as missing a row, got ' + JSON.stringify(missing));
assert.ok(/NO ROW/.test(auditOut), 'the audit must say the row is missing, got: ' + auditOut.slice(-400));
fs.rmSync(tmp, { recursive: true, force: true });

console.log('round 13526: a number a subject only mentions is not a landing, and a landing is the round its round commit names');
