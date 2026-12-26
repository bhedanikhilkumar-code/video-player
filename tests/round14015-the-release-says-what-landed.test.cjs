// Round 14015 (w22): a release says what landed, not only that something shipped.
//
// Every release this repository published carried one identical paragraph - the ZIP and npm tarball description - so the
// Releases page showed that something shipped and never what. The tag already names the round in the commit it points at,
// and rounds/NUMBERS.md already carries that round's row, so the body is assembled from both rather than written twice.
// A tag whose commit names no round, or a round with no row, refuses: a release that cannot say what landed is not one
// this repository should publish.
const test = require('node:test');
const assert = require('node:assert');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SCRIPT = path.join(ROOT, 'scripts', 'release-notes.py');
const PUBLISH = path.join(ROOT, 'scripts', 'publish-release.sh');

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

const LEDGER = [
  '# Rounds',
  '',
  '| round | lane | date | title |',
  '| --- | --- | --- | --- |',
  '| 9001 | w6 | 2026-12-24 | Round 9001 (w6): the chip names what it copies |',
  '',
].join('\n');

test('the body names the round, its lane, its ledger row and the distribution paragraph', () => {
  const dir = repo('Merge pull request: Round 9001: the chip names what it copies', LEDGER);
  const r = notes(dir, 'v99.1');
  assert.equal(r.code, 0, 'the script ran: ' + r.out);
  assert.match(r.out, /Round 9001 \(w6\)/, 'the round and the lane are named, the lane taken from the ledger when the subject has none: ' + r.out);
  assert.ok(r.out.includes('| 9001 | w6 | 2026-12-24 | Round 9001 (w6): the chip names what it copies |'),
    'and the row is quoted as rounds/NUMBERS.md writes it');
  assert.match(r.out, /Static browser app distribution/, 'and the distribution paragraph is still there');
  assert.match(r.out, /SHA256SUMS\.txt/, 'with the checksum sentence it always had');
});

test('a tag whose commit names no round is refused', () => {
  const dir = repo('Export exact remembered-start aligned WAV', LEDGER);
  const r = notes(dir, 'v99.1');
  assert.notEqual(r.code, 0, 'a release that cannot name a round does not publish a body: ' + r.out);
  assert.match(r.out, /does not name a round/, 'and says so: ' + r.out);
});

test('a round with no row in the ledger is refused', () => {
  const dir = repo('Merge pull request: Round 9002 (w7): something nobody recorded', LEDGER);
  const r = notes(dir, 'v99.1');
  assert.notEqual(r.code, 0, 'a round the ledger never recorded cannot be described: ' + r.out);
  assert.match(r.out, /no row in rounds\/NUMBERS\.md/, 'and the refusal names the file: ' + r.out);
});

test('the release job builds its body with that script', () => {
  const publish = fs.readFileSync(PUBLISH, 'utf8');
  assert.match(publish, /release-notes\.py "\$VP_TAG" > dist\/release-notes\.md/,
    'publish-release.sh writes the body from release-notes.py');
  assert.ok(publish.indexOf('Static browser app distribution') < 0,
    'and no longer carries a fixed body of its own that would overwrite it');
});
