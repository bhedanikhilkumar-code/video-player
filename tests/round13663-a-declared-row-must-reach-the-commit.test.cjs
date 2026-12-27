// Round 13663 (w4): a row a round declares it corrected must be in the commit, or the landing refuses before the PR.
//
// 13661 said it fixed the ledger row for 13653 and did not: its guard asserted the row on disk and passed, the commit carried the
// tip's version of that row instead, and the round was reported as done. merge_ledger_with_tip writes the ledger as the tip has it
// plus this round's row - deliberately - so an edit to an existing row is dropped unless the module declares REPLACED_ROWS.
//
// This builds a real repository with real commits and drives verify_committed_ledger against them: the commit that carries the
// declared replacement passes, the commit that carries the tip's row refuses and names the number, and a round that declares no
// replacement is left alone. Reading the commit rather than the worktree is the whole point - the worktree is what the old guard
// already read, and it was right about a tree the commit then replaced.
// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'commitcheck-'));
const repo = path.join(tmp, 'repo');
fs.mkdirSync(path.join(repo, 'rounds'), { recursive: true });

const git = (args) => execSync('git ' + args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
execSync('git init -q .', { cwd: repo });
git('config user.email guard@example.invalid');
git('config user.name guard');
git('config commit.gpgsign false');

const STALE = '| 13653 | w4 | 2026-12-23 | Round 13653 (w4): the lock hold cannot be swallowed |';
const RIGHT = '| 13653 | w4 | 2026-12-23 | Round 13653 (w4): the budget pre-check reads the budget that is enforced |';
const ROW52 = '| 13652 | w4 | 2026-12-23 | Round 13652 (w4): the lock hold cannot be swallowed |';
const ROW62 = '| 13662 | w4 | 2026-12-23 | Round 13662 (w4): the 13653 row is corrected by declaration |';
const writeLedger = (rows) => fs.writeFileSync(path.join(repo, 'rounds', 'NUMBERS.md'),
  ['# Round numbers', '', '| number | lane | date | subject |', '| --- | --- | --- | --- |'].concat(rows).join('\n') + '\n');

// A: the state the tip is in, with the wrong row.
writeLedger([ROW52, STALE]);
git('add -A'); git('commit -qm "A the tip"');
const A = git('rev-parse HEAD').trim();

// B: the commit that carries the correction (what a declared replacement must produce).
writeLedger([ROW52, RIGHT, ROW62]);
git('add -A'); git('commit -qm "B the correction"');
const B = git('rev-parse HEAD').trim();

// C: the commit 13661 actually made - its own row added, the correction dropped, the tip's row kept.
git('reset -q --hard ' + A);
writeLedger([ROW52, STALE, ROW62]);
git('add -A'); git('commit -qm "C the row without the correction"');
const C = git('rev-parse HEAD').trim();

// The module that declares what the round corrects, as a real patch module does.
const mod = path.join(repo, 'scripts', 'patch-1.py');
fs.mkdirSync(path.dirname(mod), { recursive: true });
fs.writeFileSync(mod, 'REPLACED_ROWS = {"13653": ' + JSON.stringify(RIGHT) + '}\n');
const noDecl = path.join(repo, 'scripts', 'patch-2.py');
fs.writeFileSync(noDecl, '# a round that corrects no row\n');

const probe = `
import importlib.util, os, json, io, contextlib
os.environ['VP_CALL_BUDGET'] = '900'
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
out = {}
for name, sha, patches in (('good', ${JSON.stringify(B)}, [${JSON.stringify(mod)}]),
                           ('lost', ${JSON.stringify(C)}, [${JSON.stringify(mod)}]),
                           ('none', ${JSON.stringify(C)}, [${JSON.stringify(noDecl)}])):
    buf, err = io.StringIO(), io.StringIO()
    code = None
    try:
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(err):
            m.verify_committed_ledger(${JSON.stringify(repo)}, sha, patches)
    except SystemExit as e:
        code = e.code
    out[name] = {'code': code, 'said': buf.getvalue() + err.getvalue()}
print('PROBE' + json.dumps(out))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 900));
const out = JSON.parse(line.slice(5));

// 1. The commit that carries the correction passes.
assert.equal(out.good.code, null, 'a commit carrying the declared row was refused: ' + JSON.stringify(out.good).slice(0, 500));

// 2. The commit that lost the correction refuses, names the row and says why.
assert.equal(out.lost.code, 2, 'a commit missing the declared row was not refused: ' + JSON.stringify(out.lost).slice(0, 500));
assert.match(out.lost.said, /13653/, 'the refusal does not name the row it lost: ' + out.lost.said.slice(0, 500));
assert.match(out.lost.said, /REPLACED_ROWS/, 'the refusal does not say what was missing: ' + out.lost.said.slice(0, 500));
assert.match(out.lost.said, /pull request was not opened/i, 'the refusal does not say the PR was not opened: ' + out.lost.said.slice(0, 500));

// 3. ACCEPT: a round that declares no replacement is not slowed down or refused.
assert.equal(out.none.code, null, 'a round declaring no replacement was refused: ' + JSON.stringify(out.none).slice(0, 400));

console.log('PASS a declared row that reaches the commit passes, a declared row that does not refuses before the PR, and a round with none is untouched');
