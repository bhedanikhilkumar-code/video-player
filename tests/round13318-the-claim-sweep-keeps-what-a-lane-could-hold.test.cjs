// Round 13318 (w12): a claim is taken before a branch is pushed, so "no commit and no branch" cannot tell a dead lane from a
// live prep - at 17:35 tonight 36 claims had neither, and one of them was a lane mid-round. The sweep therefore deletes a
// claim only when all three hold: no commit on main, no round-<n> branch, and below the live window floor. This guard plants
// one claim of each shape and shows the three keepers are untouched, then plants a dead one and shows it goes.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');
const STUB = path.join(__dirname, 'fixtures', 'claim-sweep-stub-13318.py');

// a repository of this guard's own, with a ledger that puts the live window floor at 13300 - 40 = 13260
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'claimsweep-'));
const dir = path.join(work, 'repo');
fs.mkdirSync(path.join(dir, 'rounds'), { recursive: true });
const git = (...a) => require('node:child_process').execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
git('init', '-q');
git('config', 'user.email', 'guard@example.invalid');
git('config', 'user.name', 'guard');
fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'), [
  '# rounds', '', '| round | lane | date | title |', '|---|---|---|---|',
  '| 13300 | w4 | 2026-12-22 | Round 13300 (w4): the newest round on main |',
  '| 12742 | w9 | 2026-12-21 | Round 12742 (w9): a number a commit on main names |',
  '',
].join('\n'));
fs.writeFileSync(path.join(dir, 'README.md'), 'fixture\n');
git('add', '.'); git('commit', '-qm', 'Round 12100 (w9): a number a commit on main names');
git('remote', 'add', 'origin', dir);
git('push', '-q', 'origin', 'HEAD:refs/heads/main');
git('fetch', '-q', 'origin');
git('update-ref', 'refs/remotes/origin/main', git('rev-parse', 'HEAD'));

const log = path.join(work, 'calls.json');
const run = (extra) => {
  const r = spawnSync('python3', [LAND, '--sweep-claims', '--repo-dir', dir].concat(extra || []), {
    cwd: dir, encoding: 'utf8',
    env: Object.assign({}, process.env, {
      VP_LAND_API_STUB: STUB, VP_LAND_REEXEC: '1', VP_CLAIM_SWEEP_LOG: log,
      // 12741 has a branch, 12742 has a commit on main, 13301 is above the floor, 12000 is dead
      VP_CLAIM_SWEEP_CLAIMS: JSON.stringify(['11999', '12000', '12100', '12500', '13301']),
      VP_CLAIM_SWEEP_BRANCHES: JSON.stringify(['w4/round-12000']),
    }),
  });
  return { status: r.status, out: (r.stdout || '') + (r.stderr || '') };
};

// 1. the dry run names the floor, keeps the three, and deletes nothing
const dry = run(['--dry-run', '--claim-floor', '12400']);
assert.equal(dry.status, 0, 'the dry run exits 0 (' + dry.out.slice(-400) + ')');
assert.match(dry.out, /refs\/claims\/\* before: 5/, 'it counts the claims before (' + dry.out.slice(-400) + ')');
assert.match(dry.out, /live window floor is 12400 \(given by the caller\)/, 'it prints the floor it was given (' + dry.out.slice(-400) + ')');
assert.match(dry.out, /keeping claim 12500 - at or above the live window floor 12400/, 'a claim below main own floor but inside the live window stays - the w17 shape (' + dry.out.slice(-400) + ')');
assert.match(dry.out, /keeping claim 12000 - a branch names it/, 'the claim with a branch is kept (' + dry.out.slice(-400) + ')');
assert.match(dry.out, /keeping claim 12100 - a commit on main names it/, 'the claim with a commit is kept (' + dry.out.slice(-400) + ')');
assert.match(dry.out, /keeping claim 13301 - at or above the live window floor/, 'the claim above the floor is kept (' + dry.out.slice(-400) + ')');
assert.match(dry.out, /would delete 1 claim\(s\): 11999/, 'and exactly the dead claim would go (' + dry.out.slice(-400) + ')');
const dryCalls = JSON.parse(fs.readFileSync(log, 'utf8'));
assert.deepEqual(dryCalls.filter((c) => c.method === 'DELETE'), [], 'a dry run deletes nothing');

// 2. the real run deletes the dead one and leaves the three
const real = run(['--claim-floor', '12400']);
assert.equal(real.status, 0, 'the sweep exits 0 (' + real.out.slice(-400) + ')');
assert.match(real.out, /deleted 1 claim\(s\), could not confirm 0: 11999/, 'it deletes the dead claim (' + real.out.slice(-400) + ')');
assert.match(real.out, /refs\/claims\/\* after: 4/, 'and the count after is three (' + real.out.slice(-400) + ')');
const calls = JSON.parse(fs.readFileSync(log, 'utf8'));
const deleted = calls.filter((c) => c.method === 'DELETE').map((c) => c.path);
assert.deepEqual(deleted, ['/repos/bhedanikhilkumar-code/video-player/git/refs/claims/11999'],
  'exactly one claim is deleted, and it is the dead one (' + JSON.stringify(deleted) + ')');

// 3. without a floor the sweep deletes nothing: a floor derived from main cannot see a lane that has not pushed yet
const nofloor = run(['--dry-run']);
assert.equal(nofloor.status, 0, 'a run without a floor exits 0 (' + nofloor.out.slice(-300) + ')');
assert.match(nofloor.out, /no --claim-floor was given, so nothing is deleted/, 'and it says why it deletes nothing (' + nofloor.out.slice(-400) + ')');
assert.doesNotMatch(nofloor.out, /would delete/, 'it does not even name a deletion (' + nofloor.out.slice(-400) + ')');

console.log('PASS the claim sweep deletes the claim nobody can hold and leaves the ones a commit, a branch or the live window could still be using');
