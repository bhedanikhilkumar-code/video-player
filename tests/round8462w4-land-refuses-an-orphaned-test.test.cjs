// Round 8462 (worker 4), the guard's second half: land.py refuses a --test that is neither in --files nor in the base.
//
// A test named on --test but left out of --files runs before the commit and is never committed, so the round's proof is
// a file that only ever lived in a sandbox - worker 3 found round 9399's test had never reached the repo at all. But a
// test that is ALREADY on the branch is not orphaned by being left out of --files: it is only being run again as a
// witness that this landing did not break it, and round 8462 could not name round 8460's test alongside its own until
// this exception existed. So the refusal is for a file that is neither in --files nor in the base tree, and the message
// says both facts so the next lane knows which half it hit.
//
// Asserted here through --check-only, so nothing is committed: an untracked new test that is not in --files is refused
// with both facts in the message; a test that is already in the base tree is accepted as a witness while it stays out of
// --files; the same landing with the new test in --files passes the preflight.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

// Round 13120 (w4): the same repair as 8739's - the run happens in the fixture repo (12818) with the network stubbed, so the
// ledger row a --check-only run writes lands in the fixture and no call leaves the box.
const { fixtureRepo } = require('./fixture-repo.cjs');
const fx = fixtureRepo();
const ROOT = fx.dir;
const base = fx.head;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land8462b-'));
// a witness that is already on the branch, and a brand-new test that only exists in this worktree
const WITNESS = 'tests/round8460w4-motion-ring.browser.cjs';
const ORPHAN = 'tests/zz-orphan-8462-guard.test.cjs';

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

const write = (name, text) => { const p = path.join(tmp, name); fs.writeFileSync(p, text); return p; };
const msg = write('msg.txt', 'Round 8462: an orphaned test is refused\n');

// scripts/land.py is the file the landing touches, so the patch has to declare its real base hash
const target = 'scripts/land.py';
const realHash = crypto.createHash('sha256')
  .update(spawnSync('git', ['cat-file', 'blob', base + ':' + target], { cwd: ROOT }).stdout).digest('hex');
// this test file is itself modified in the worktree, so preflight wants its base hash too
const SELF = 'tests/round8462w4-land-refuses-an-orphaned-test.test.cjs';
const selfHash = crypto.createHash('sha256')
  .update(spawnSync('git', ['cat-file', 'blob', base + ':' + SELF], { cwd: ROOT }).stdout).digest('hex');
// Round 13635 (w9-notes): the ledger file moved into the declaration too. A landing records its row in
// rounds/NUMBERS.md and commits that line, so the preflight now asks the module for the ledger's base hash as well;
// this fixture's module declared only the two files it was testing and was refused before either case could run.
const LEDGER = 'rounds/NUMBERS.md';
const ledgerHash = crypto.createHash('sha256')
  .update(spawnSync('git', ['cat-file', 'blob', base + ':' + LEDGER], { cwd: ROOT }).stdout).digest('hex');
const goodDecl = write('patch-good.py', 'BASEFILE_0 = "' + target + ' ' + realHash + '"\nBASEFILE_1 = "' + SELF + ' ' + selfHash + '"\nBASEFILE_2 = "' + LEDGER + ' ' + ledgerHash + '"\n');
const noMarkers = path.join(tmp, 'no-markers.txt');

function land(files, tests) {
  const args = ['scripts/land.py', '--branch', 'w4/orphan-guard', '--base', base,
    '--message-file', msg, '--title-file', msg, '--body-file', msg, '--files', ...files,
    '--patch', goodDecl, '--markers', noMarkers, '--no-prep', '--check-only'];
  if (tests.length) args.push('--test', ...tests);
  const r = spawnSync('python3', args, { cwd: ROOT, encoding: 'utf8', env: fx.env });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

check('the witness is really on the branch, and the orphan is really new', () => {
  const inBase = (p) => spawnSync('git', ['cat-file', '-e', base + ':' + p], { cwd: ROOT }).status === 0;
  assert.ok(inBase(WITNESS), WITNESS + ' is not in the base tree, so this test would prove nothing');
  assert.ok(!inBase(ORPHAN), ORPHAN + ' is already in the base tree, so it is not an orphan');
});

check('a new test named on --test but not in --files is refused, and the message says both halves', () => {
  fs.writeFileSync(path.join(ROOT, ORPHAN), '// only ever in this worktree\n');
  try {
    const r = land([target], [ORPHAN]);
    assert.notEqual(r.code, 0, 'expected a refusal, got exit 0: ' + r.out.slice(-300));
    assert.ok(r.out.includes(ORPHAN), 'the message should name the orphaned path: ' + r.out.slice(-400));
    assert.match(r.out, /neither among --files nor already in/, r.out.slice(-400));
  } finally {
    fs.rmSync(path.join(ROOT, ORPHAN), { force: true });
  }
});

check('a test already on the branch is accepted as a witness without being listed in --files', () => {
  const r = land([target], [WITNESS]);
  assert.equal(r.code, 0, 'expected the preflight to pass, got exit ' + r.code + ': ' + r.out.slice(-400));
  assert.match(r.out, /preflight passed/, r.out.slice(-300));
});

check('a new test listed in both places passes the preflight', () => {
  fs.writeFileSync(path.join(ROOT, ORPHAN), '// listed in --files this time\n');
  try {
    const r = land([target, ORPHAN], [ORPHAN]);
    assert.equal(r.code, 0, 'expected the preflight to pass, got exit ' + r.code + ': ' + r.out.slice(-400));
  } finally {
    fs.rmSync(path.join(ROOT, ORPHAN), { force: true });
  }
});

fx.cleanup();
if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
