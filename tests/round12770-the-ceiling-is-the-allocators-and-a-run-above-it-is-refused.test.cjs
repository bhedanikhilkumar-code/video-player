// GUARD-BUDGET: 15 s - this guard runs land.py twice against a fixture ledger and finishes in about 1 s.
//
// Round 12770 (w4): the ceiling a lane reads is the one the allocator uses, and it is a function, not max() of the column.
//
// At 11:48 I swept claim refs on a ceiling I computed by hand from rounds/NUMBERS.md, and the file's highest row is 227939
// - a real w6 round whose number came from an allocator outlier. The allocator never believed it: highest_round() groups
// numbers into runs of neighbours closer than ROUND_GAP and believes the run the ledger lives in, so it would have said
// 12741. The rule existed and was correct; I re-derived it in a shell pipeline and deleted other lanes' claims with the
// answer. So the function is now reachable: --highest prints the number the allocator would believe.
//
// Two cases, because round 11287 fixed a second half that a simplification would bring back: a single real row cannot lend
// its neighbours legitimacy, so a run above the believed one is dropped whole.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'highest-'));

function ledger(rows) {
  const dir = fs.mkdtempSync(path.join(tmp, 'repo-'));
  fs.mkdirSync(path.join(dir, 'rounds'));
  fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'),
    '| number | lane | date | round |\n| --- | --- | --- | --- |\n' + rows.join('\n') + '\n');
  // Round 16939 (w4): highest_round reads the ledger at origin/main through git, so the fixture has to be a repository with that ref -
  // a plain directory has no ledger and the ceiling came back as 0. The commit subjects are the rows' own titles, which is what a
  // landing's merge subject looks like.
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  git('init', '-q', '-b', 'main');
  git('-c', 'user.email=a@b', '-c', 'user.name=a', 'add', 'rounds/NUMBERS.md');
  git('-c', 'user.email=a@b', '-c', 'user.name=a', 'commit', '-q', '-m', 'the ledger');
  git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  return dir;
}

function highest(dir) {
  const run = spawnSync('python3', [LAND, '--highest', '--repo-dir', dir], {
    cwd: ROOT, encoding: 'utf8', timeout: 60000,
    env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1', VP_LAND_REEXEC: '1' }),
  });
  return { code: run.status, out: String(run.stdout || '').trim(), err: String(run.stderr || '') };
}

const row = (n, lane, title) => '| ' + n + ' | ' + lane + ' | 2026-12-19 | Round ' + n + ' (' + lane + '): ' + title + ' |';

// 1. a lone six-digit outlier does not move the ceiling, and it is named rather than silently dropped
const one = highest(ledger([row(12730, 'w4', 'a stack note'), row(12741, 'w4', 'the claim list'),
                            row(227939, 'w6', 'a passport file that cannot be read')]));
assert.equal(one.code, 0, '--highest must answer, exit ' + one.code + ': ' + one.err.slice(-300));
assert.equal(one.out, '12741', 'the ceiling is the run the ledger lives in, not the highest row, got ' + one.out);
assert.ok(/227939/.test(one.err), 'the refused number must be named on stderr, got ' + one.err.slice(-200));

// 2. the subtler half: a real row at the outlier plus its neighbours is a run, and the whole run is refused
// the cluster has to outnumber the outlier run: highest_round believes the run holding the most numbers, and a fixture
// that broke that rule would be testing a rule the function does not have.
const run = highest(ledger([row(12730, 'w4', 'a stack note'), row(12731, 'w4', 'one more'), row(12732, 'w4', 'and another'),
                            row(12741, 'w4', 'the claim list'),
                            row(227939, 'w6', 'a passport file that cannot be read'),
                            row(227940, 'w6', 'the next one'), row(227941, 'w3', 'and the next')]));
assert.equal(run.code, 0, '--highest must answer, exit ' + run.code + ': ' + run.err.slice(-300));
assert.equal(run.out, '12741', 'a run above the believed one is refused whole, got ' + run.out);
assert.ok(/22794[01]/.test(run.err), 'every number in the refused run must be named, got ' + run.err.slice(-200));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('round 12770: the ceiling a lane reads is the allocator ceiling, and a run above it is refused whole');
