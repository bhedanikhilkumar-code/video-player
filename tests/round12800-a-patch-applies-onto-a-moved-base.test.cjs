// GUARD-BUDGET: 20 s - four scratch repos, one python helper each, and it finishes in about 2 s.
//
// Round 12800 (w4): a round's patch applies onto a base that moved, a real conflict refuses and leaves the tree at the base,
// and a patch whose pre-image is not in the clone is refused rather than retried into the fallback mode.
//
// The fallback is the reason this guard exists. `git apply --3way` prints "Falling back to direct application..." when the
// blob it records as the pre-image is missing, and in that mode it writes the post-image over whatever is there - which can
// overwrite a line another lane changed in the same place, silently, with every test green. So a missing pre-image is a
// refusal, and the case that proves it is case four.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const HELPER = process.env.VP_APPLYPATCH || path.join(ROOT, 'scripts', 'applypatch.py');
assert.ok(fs.existsSync(HELPER), 'the helper is not at ' + HELPER);

function repo(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'apply-' + name + '-'));
  const git = (...a) => {
    const r = spawnSync('git', a, { cwd: dir, encoding: 'utf8' });
    if (r.status !== 0) throw new Error('git ' + a.join(' ') + ': ' + (r.stdout || '') + (r.stderr || ''));
    return r.stdout;
  };
  git('init', '-q');
  git('config', 'user.email', 'guard@example.invalid');
  git('config', 'user.name', 'guard');
  return { dir, git };
}

function commitFile(r, body, message) {
  fs.writeFileSync(path.join(r.dir, 'f.txt'), body);
  r.git('add', 'f.txt');
  r.git('commit', '-qm', message);
}

function patchOf(r, edit, name) {
  const before = fs.readFileSync(path.join(r.dir, 'f.txt'), 'utf8');
  fs.writeFileSync(path.join(r.dir, 'f.txt'), edit(before));
  const diff = r.git('diff');
  r.git('checkout', '-q', '--', 'f.txt');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'patch-')), name);
  fs.writeFileSync(file, diff);
  return file;
}

function apply(r, patch, env) {
  return spawnSync('python3', [HELPER, patch], {
    cwd: r.dir, encoding: 'utf8', timeout: 60000,
    env: Object.assign({}, process.env, env || { VP_APPLY_3WAY: '1' }),
  });
}

// case one, the case that must ACCEPT: an unmoved base applies plainly and never reaches the retry
const c1 = repo('clean');
commitFile(c1, 'alpha\nbeta\ngamma\ndelta\n', 'base');
const p1 = patchOf(c1, (s) => s.replace('gamma', 'gamma changed'), 'clean.patch');
let run = apply(c1, p1);
assert.equal(run.status, 0, 'a clean base must apply: ' + (run.stdout || '') + (run.stderr || ''));
assert.match(run.stdout, /applied plainly/, 'a clean base must say it applied plainly, got ' + run.stdout);
assert.match(fs.readFileSync(path.join(c1.dir, 'f.txt'), 'utf8'), /gamma changed/, 'the change must be on disk');

// case two, the case that must ACCEPT on a moved base: unrelated lines above the hunk
const c2 = repo('moved');
commitFile(c2, 'alpha\nbeta\ngamma\ndelta\n', 'base');
const p2 = patchOf(c2, (s) => s.replace('gamma', 'gamma changed'), 'moved.patch');
commitFile(c2, 'zero\nalpha\nbeta\ngamma\ndelta\n', 'moved');
run = apply(c2, p2);
assert.equal(run.status, 0, 'a moved base must still apply: ' + (run.stdout || '') + (run.stderr || ''));
assert.match(run.stdout, /--3way onto a moved base/, 'the retry must say it was the retry, got ' + run.stdout);
assert.match(fs.readFileSync(path.join(c2.dir, 'f.txt'), 'utf8'), /gamma changed/, 'the change must be on disk');

// case three, the one that earns the round: a real conflict refuses AND leaves the tree at the base
const c3 = repo('conflict');
commitFile(c3, 'alpha\nbeta\ngamma\ndelta\n', 'base');
const p3 = patchOf(c3, (s) => s.replace('gamma', 'gamma ours'), 'conflict.patch');
commitFile(c3, 'alpha\nbeta\ngamma theirs\ndelta\n', 'theirs');
run = apply(c3, p3);
assert.equal(run.status, 1, 'a real conflict must refuse: ' + (run.stdout || '') + (run.stderr || ''));
assert.doesNotMatch(fs.readFileSync(path.join(c3.dir, 'f.txt'), 'utf8'), /<<<<<<<|>>>>>>>/,
  'a refused conflict must not leave markers in the file');
assert.equal(c3.git('ls-files', '-u').trim(), '', 'a refused conflict must not leave unmerged index entries');
assert.equal(c3.git('status', '--porcelain').trim(), '', 'a refused conflict must leave the tree where it was handed it');
assert.match(fs.readFileSync(path.join(c3.dir, 'f.txt'), 'utf8'), /gamma theirs/,
  'the other lane\'s line must still be there after the refusal');

// case four: a patch whose pre-image blob is not in the clone is refused, not retried into the fallback
const c4 = repo('blobless');
commitFile(c4, 'alpha\nbeta\ngamma\ndelta\n', 'base');
const p4 = patchOf(c4, (s) => s.replace('gamma', 'gamma changed'), 'blobless.patch');
fs.writeFileSync(path.join(c4.dir, 'f.txt'), 'alpha\nbeta\ngamma other\ndelta\n');
c4.git('commit', '-qam', 'someone else changed the same line');
fs.writeFileSync(p4, fs.readFileSync(p4, 'utf8').replace(/^index [0-9a-f]+\.\.[0-9a-f]+/m, 'index 0123456789abcdef0123456789abcdef01234567..89abcdef0123456789abcdef0123456789abcdef'));
run = apply(c4, p4);
assert.equal(run.status, 1, 'a patch with no pre-image must refuse: ' + (run.stdout || '') + (run.stderr || ''));
assert.match(String(run.stderr || ''), /fall back to direct application/,
  'the refusal must name the fallback it is avoiding, got ' + String(run.stderr || ''));
assert.match(fs.readFileSync(path.join(c4.dir, 'f.txt'), 'utf8'), /gamma other/,
  'the other lane\'s line must not be overwritten by a refused patch');

console.log('round 12800: a patch applies on a moved base, a conflict refuses and leaves the tree at the base, and a patch with no pre-image is refused rather than retried');
