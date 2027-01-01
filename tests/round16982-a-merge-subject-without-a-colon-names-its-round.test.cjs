// Round 16982 (w5): a merge subject that names its round with no colon after the number still names it.
//
// Measured on the tip: the tag v551.3 points at "Merge pull request: Round 16874 two position undos take their write's
// verdict", release-notes.py matched only the colon form and the number-only trailing form, refused with "does not name
// a round", and that version shipped a tag with no Release and no npm package. The colon-less title form is read where a
// merge names its round - after the container a merge subject opens with - so a bare subject that only passes through a
// number is still refused, which round15496 pinned and this guard keeps pinned.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');

function run(cmd, args, cwd) {
  return execFileSync(cmd, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

function repo(subject, ledger) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-notes-'));
  run('git', ['init', '-q'], dir);
  run('git', ['config', 'user.email', 'guard@example.invalid'], dir);
  run('git', ['config', 'user.name', 'guard'], dir);
  fs.mkdirSync(path.join(dir, 'rounds'));
  fs.writeFileSync(path.join(dir, 'rounds', 'NUMBERS.md'), ledger);
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
  run('git', ['add', '-A'], dir);
  run('git', ['commit', '-qm', subject], dir);
  run('git', ['tag', '-a', 'v99.1', '-m', 'release'], dir);
  return dir;
}

function notes(dir, tag) {
  const r = spawnSync('python3', [path.join(ROOT, 'scripts', 'release-notes.py'), tag], { cwd: dir, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

const ROW = '| 16874 | w2 | 2026-12-31 | Round 16874 (w2): two position undos take their write\'s verdict |';
const LEDGER = ['# Rounds', '', '| round | lane | date | title |', '| --- | --- | --- | --- |', ROW, ''].join('\n');

test('the merge subject v551.3 carried - a round and a title, no colon - names its round, lane and row', () => {
  const dir = repo("Merge pull request: Round 16874 two position undos take their write's verdict", LEDGER);
  const r = notes(dir, 'v99.1');
  assert.equal(r.code, 0, 'the colon-less merge subject releases: ' + r.out);
  assert.match(r.out, /^Round 16874 \(w2\)/m, 'the round and the lane are named: ' + r.out);
  assert.ok(r.out.includes(ROW), 'and the ledger row is quoted: ' + r.out);
  assert.match(r.out, /Static browser app distribution/, 'and the distribution paragraph is still there');
});

test('a bare subject that only passes through a number is still refused', () => {
  const dir = repo('Round 9001 shipped without a title', LEDGER);
  const r = notes(dir, 'v99.1');
  assert.notEqual(r.code, 0, 'the number is not the subject, so this is not a round subject: ' + r.out);
  assert.match(r.out, /does not name a round/, 'and the refusal says so: ' + r.out);
});

test('the colon form and the number-only form are unchanged', () => {
  const colon = notes(repo('Merge pull request: Round 16874: two position undos take their write\'s verdict', LEDGER), 'v99.1');
  assert.equal(colon.code, 0, 'the colon form still releases: ' + colon.out);
  assert.match(colon.out, /^Round 16874 \(w2\)/m, 'and names the round: ' + colon.out);
  const bare = notes(repo('Round 16874', LEDGER), 'v99.1');
  assert.equal(bare.code, 0, 'the number-only form still releases: ' + bare.out);
  assert.match(bare.out, /^Round 16874 \(w2\)/m, 'and names the round: ' + bare.out);
});
