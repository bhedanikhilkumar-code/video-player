// Round 15496 (w19): a subject that ends at the round number still names its round.
//
// Tag v173.9 pointed at a merge whose subject is "Round 15468" - the number and nothing after it. release-notes.py
// matched only the colon form, refused with "does not name a round", and that version shipped no release and no npm
// package. The number is enough: the ledger row carries the title and the lane. The trailing form is anchored to the
// end of the subject, so a subject that only passes through a number stays refused.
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

const ROW = '| 9001 | w6 | 2026-12-24 | Round 9001 (w6): the chip names what it copies |';
const LEDGER = ['# Rounds', '', '| round | lane | date | title |', '| --- | --- | --- | --- |', ROW, ''].join('\n');

test('a subject that ends at the number still names its round, title and lane from the ledger', () => {
  const dir = repo('Round 9001', LEDGER);
  const r = notes(dir, 'v99.1');
  assert.equal(r.code, 0, 'the script ran on a number-only subject: ' + r.out);
  assert.match(r.out, /^Round 9001 \(w6\)/m, 'the round and the lane are named: ' + r.out);
  assert.ok(r.out.includes(ROW), 'and the ledger row is quoted: ' + r.out);
  assert.match(r.out, /Static browser app distribution/, 'and the distribution paragraph is still there');
});

test('the merge subject the v173.9 tag carried is the same shape, and it names its round too', () => {
  const dir = repo('Merge pull request: Round 9001', LEDGER);
  const r = notes(dir, 'v99.1');
  assert.equal(r.code, 0, 'the merge subject "Merge pull request: Round 9001" releases: ' + r.out);
  assert.match(r.out, /^Round 9001 \(w6\)/m, 'and names the round with its lane: ' + r.out);
});

test('the colon form is unchanged', () => {
  const dir = repo('Merge pull request: Round 9001: the chip names what it copies', LEDGER);
  const r = notes(dir, 'v99.1');
  assert.equal(r.code, 0, 'a subject that carries its title still releases: ' + r.out);
  assert.match(r.out, /^Round 9001 \(w6\)/m, 'and names the round: ' + r.out);
});

test('a subject that only passes through a number is still refused', () => {
  const dir = repo('Round 9001 shipped without a title', LEDGER);
  const r = notes(dir, 'v99.1');
  assert.notEqual(r.code, 0, 'the number is not at the end, so this is not a round subject: ' + r.out);
  assert.match(r.out, /does not name a round/, 'and the refusal says so: ' + r.out);
});

test('a subject that names no round at all is still refused', () => {
  const dir = repo('Export exact remembered-start aligned WAV', LEDGER);
  const r = notes(dir, 'v99.1');
  assert.notEqual(r.code, 0, 'nothing here names a round: ' + r.out);
  assert.match(r.out, /does not name a round/, 'and the refusal says so: ' + r.out);
});

test('a number-only subject whose round has no ledger row is refused, so no release invents a title', () => {
  const dir = repo('Round 9002', LEDGER);
  const r = notes(dir, 'v99.1');
  assert.notEqual(r.code, 0, 'there is no row to take a title from: ' + r.out);
  assert.match(r.out, /no row in rounds\/NUMBERS\.md/, 'and the refusal names the file: ' + r.out);
});
