// Round 15529 (w19): a release quotes the ledger main carries, not the one the tag was cut with.
//
// v173.9's release quoted "Round 15468 19 (w19)" - the row as that tag was cut - long after the row was corrected on main.
// release-notes.py reads the ledger from origin/main now, and only falls back to the worktree copy when there is no remote
// to ask (a guard's temp repo, or a checkout with no network).
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts', 'release-notes.py');

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

const TAG_ROW = '| 9001 | w6 | 2026-12-24 | Round 9001 19 (w6): the chip names what it copies |';
const MAIN_ROW = '| 9001 | w6 | 2026-12-24 | Round 9001 (w6): the chip names what it copies |';

function ledger(row) {
  return ['# Rounds', '', '| round | lane | date | title |', '| --- | --- | --- | --- |', row, ''].join('\n');
}

function notes(dir, tag) {
  const r = spawnSync('python3', [SCRIPT, tag], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

// A repo whose tag carries the old row and whose origin/main carries the corrected one - the shape v173.9 had.
function repoWithRemote() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'release-ledger-'));
  const work = path.join(root, 'work');
  const bare = path.join(root, 'origin.git');
  fs.mkdirSync(work);
  git(['init', '-q'], work);
  git(['config', 'user.email', 'guard@example.invalid'], work);
  git(['config', 'user.name', 'guard'], work);
  fs.mkdirSync(path.join(work, 'rounds'));
  fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'), ledger(TAG_ROW));
  fs.writeFileSync(path.join(work, 'index.html'), '<!doctype html>\n');
  git(['add', '-A'], work);
  git(['commit', '-qm', 'Merge pull request: Round 9001'], work);
  git(['tag', '-a', 'v99.1', '-m', 'release'], work);
  fs.writeFileSync(path.join(work, 'rounds', 'NUMBERS.md'), ledger(MAIN_ROW));
  git(['add', '-A'], work);
  git(['commit', '-qm', 'Round 9002: the row is corrected on main'], work);
  git(['init', '-q', '--bare', bare], work);
  git(['remote', 'add', 'origin', bare], work);
  git(['push', '-q', 'origin', 'HEAD:main'], work);
  // Back to the tag, so the worktree copy is the old row - what a release checkout really looks like.
  git(['reset', '-q', '--hard', 'v99.1'], work);
  return work;
}

test('a tag cut before the row was corrected still quotes main\'s row', () => {
  const dir = repoWithRemote();
  const r = notes(dir, 'v99.1');
  assert.equal(r.code, 0, 'the script ran: ' + r.out);
  assert.ok(r.out.includes(MAIN_ROW), 'the corrected row from main is quoted: ' + r.out);
  assert.ok(!r.out.includes(TAG_ROW), 'and the row the tag was cut with is not: ' + r.out);
  assert.match(r.out, /the ledger came from origin\/main/, 'and it says where the row came from');
});

test('with no remote to ask, the worktree copy is still used and the release is not refused', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-noremote-'));
  git(['init', '-q'], dir);
  git(['config', 'user.email', 'guard@example.invalid'], dir);
  git(['config', 'user.name', 'guard'], dir);
  fs.mkdirSync(path.join(dir, 'rounds'));
  fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'), ledger(TAG_ROW));
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
  git(['add', '-A'], dir);
  git(['commit', '-qm', 'Merge pull request: Round 9001'], dir);
  git(['tag', '-a', 'v99.1', '-m', 'release'], dir);
  const r = notes(dir, 'v99.1');
  assert.equal(r.code, 0, 'the release still gets a body: ' + r.out);
  assert.ok(r.out.includes(TAG_ROW), 'from the copy in the tree: ' + r.out);
  assert.match(r.out, /the ledger came from this tree/, 'and it says so');
});
