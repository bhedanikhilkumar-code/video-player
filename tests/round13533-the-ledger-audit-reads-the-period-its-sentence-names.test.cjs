// GUARD-BUDGET: 90 s - one fixture repository with a local origin, 650 commits to push a round out of a 600-commit window,
// and one python driver; about 12 s.
//
// Round 13533 (w3), from main: the audit's sentence names a PERIOD - "every round that landed since <day> has a row" - and the
// read behind it was the last 600 commits. On 2026-12-23 those 600 commits reached back only to 12-21 while 1882 rounds had
// landed since the ledger's first day, so 1580 rounds were vouched for without being read. A date is the fact and a commit
// count is not, and a sentence that names a period it did not read is the shape this thread is removing.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const env = Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' });

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ledger-window-'));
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
fs.writeFileSync(path.join(tree, 'b.md'), 'b\n');
g(tree, 'add', '-A');
g(tree, 'commit', '-q', '-m', 'Round 13998 (w3): a round with no row, early in the period');
for (let i = 0; i < 650; i++) {
  const c = g(tree, 'commit', '-q', '--allow-empty', '-m', 'a plain commit ' + i + ', which names no round at all');
  if (c.status !== 0) throw new Error('fixture commit failed: ' + c.stderr);
}
g(tree, 'remote', 'add', 'origin', bare);
g(tree, 'push', '-q', 'origin', 'master:main');

const AUDIT = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
print('RESULT ' + json.dumps(land.report_ledger_gaps(${JSON.stringify(tree)})))
`;
const audit = spawnSync('python3', ['-c', AUDIT], { cwd: ROOT, encoding: 'utf8', timeout: 120000, env });
const out = String(audit.stdout || '') + String(audit.stderr || '');
const line = out.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the audit should answer: ' + out.slice(-600));
const missing = JSON.parse(line.slice('RESULT '.length));
assert.ok(Array.isArray(missing) && missing.includes('13998'),
  'a round that landed inside the period the sentence names must be counted even when it is older than 600 commits, got '
  + JSON.stringify(missing) + ' from: ' + out.slice(-500));
assert.ok(/NO ROW/.test(out), 'and the audit must say the row is missing, got: ' + out.slice(-400));
fs.rmSync(tmp, { recursive: true, force: true });

console.log('round 13533: the ledger audit reads the period its sentence names, not the last 600 commits');
