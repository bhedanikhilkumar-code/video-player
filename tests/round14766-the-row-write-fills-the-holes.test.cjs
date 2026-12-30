// GUARD-BUDGET: 30 s
// Round 14766 (w13), from main and 14732's missing row: the row write must fill the holes the record already has.
//
// A round landed on main (14732) with no row in rounds/NUMBERS.md. The writer a landing comes back through after its prep
// added this round's own row and corrected a "?" lane, and left the hole alone - so the audit after the merge failed the
// call. To the lane that is an ABORT on work that is already on main, and the lane tries again.
//
// This guard drives that writer on a repo of its own: a ledger with one row, a main whose history carries a round the ledger
// has none of, and a landing that adds its own row. Both rows must be in the file, and the hole must be named.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r14766-'));
const sh = (cmd, args) => execFileSync(cmd, args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

sh('git', ['init', '-q', '.']);
sh('git', ['config', 'user.email', 'guard@example.invalid']);
sh('git', ['config', 'user.name', 'guard']);
fs.mkdirSync(path.join(dir, 'rounds'), { recursive: true });
const LEDGER = path.join('rounds', 'NUMBERS.md');
fs.writeFileSync(path.join(dir, LEDGER), [
  '# Rounds',
  '',
  '| round | lane | day | title |',
  '| --- | --- | --- | --- |',
  '| 90001 | w1 | 2026-12-27 | Round 90001 (w1): the row that is there |',
  ''
].join('\n'));
sh('git', ['add', '-A']);
sh('git', ['commit', '-qm', 'Round 90001 (w1): the row that is there']);
// A round that landed on main and never got a row: the hole this guard is about.
fs.writeFileSync(path.join(dir, 'probe.txt'), 'x\n');
sh('git', ['add', '-A']);
sh('git', ['commit', '-qm', 'Merge pull request: Round 90002: the hole in the record']);
sh('git', ['update-ref', 'refs/remotes/origin/main', 'HEAD']);

const driver = path.join(dir, 'drive.py');
fs.writeFileSync(driver, [
  'import sys',
  'sys.path.insert(0, ' + JSON.stringify(path.join(ROOT, 'scripts')) + ')',
  'import land',
  "land.record_in_ledger(" + JSON.stringify(dir) + ", 90003, 'w13', 'Round 90003 (w13): this landing')",
  ''
].join('\n'));
const out = sh('python3', [driver]);

const ledger = fs.readFileSync(path.join(dir, LEDGER), 'utf8');
assert.ok(/\|\s*90003\s*\|/.test(ledger), 'the landing writes its own row');
assert.ok(/\|\s*90002\s*\|/.test(ledger),
  'the writer must also fill the row the record had no row for (90002) - a hole left here fails the audit after the merge, '
  + 'when the work is already on main and the lane only sees an ABORT');
assert.match(out, /the ledger had no row for 90002 and this landing wrote it/,
  'and it must say which row it filled, so the next hole does not stay quiet');
console.log('ok - the row write fills the hole the record already had');
