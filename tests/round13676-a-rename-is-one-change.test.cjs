// Round 13676 (w4): a renamed file is one change, not a change and a garbage path.
//
// tree_changes() reads `git status --porcelain -z` as "<status> <path>" per NUL-separated record. With -z a RENAME is two
// records: the new path with the status "R ", then the OLD path with no status at all. The old path was therefore read as
// "<status><path>", and its tail arrived as a changed path the landing could not carry - "the prepared tree has 1 changed path(s)
// this landing does not carry: -2.0cc4fa7fa8.js". check-bundles requires a bundle's name to carry its content hash, so every
// bundle round renames a file and every bundle round hit it; it cost w19 three launches.
//
// This builds real repositories and drives tree_changes: a renamed file must be reported once, by its new path; a delete plus an
// add must still be two paths; and an ordinary modification must still be one.
// GUARD-BUDGET: 30 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const land = path.join(root, 'scripts', 'land.py');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'renameparse-'));

const git = (repo, args) => execSync('git ' + args, { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const repoWith = (name, files) => {
  const repo = path.join(tmp, name);
  fs.mkdirSync(repo, { recursive: true });
  execSync('git init -q .', { cwd: repo });
  git(repo, 'config user.email guard@example.invalid');
  git(repo, 'config user.name guard');
  git(repo, 'config commit.gpgsign false');
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(repo, rel)), { recursive: true });
    fs.writeFileSync(path.join(repo, rel), body);
  }
  git(repo, 'add -A');
  git(repo, 'commit -qm base');
  return repo;
};

// 1. A rename, exactly the shape a bundle round makes: the name carries the content hash, so it changes.
const renamed = repoWith('renamed', { 'public/app-1.0cc4fa7fa8.js': 'console.log(1)\n', 'public/index.html': '<script src="/app-1.0cc4fa7fa8.js"></script>\n' });
git(renamed, 'mv public/app-1.0cc4fa7fa8.js public/app-2.0cc4fa7fa8.js');

// 2. A delete and an add of a different file: two ordinary records, both must survive.
const deleted = repoWith('deleted', { 'public/app-old.js': 'console.log(1)\n', 'keep.txt': 'k\n' });
fs.unlinkSync(path.join(deleted, 'public', 'app-old.js'));
fs.writeFileSync(path.join(deleted, 'public', 'app-new.js'), 'console.log(2)\n');
git(deleted, 'add public/app-new.js');   // tracked, so it reads as an ADD rather than an untracked path (which tree_changes skips by design)

// 3. An ordinary modification.
const modified = repoWith('modified', { 'src/a.js': 'one\n' });
fs.writeFileSync(path.join(modified, 'src', 'a.js'), 'two\n');

const probe = `
import importlib.util, json
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(land)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
out = {}
for name, repo in (('renamed', ${JSON.stringify(renamed)}), ('deleted', ${JSON.stringify(deleted)}), ('modified', ${JSON.stringify(modified)})):
    try:
        out[name] = sorted(m.tree_changes(repo))
    except Exception as e:
        out[name] = 'ERROR: %s: %s' % (type(e).__name__, e)
print('PROBE' + json.dumps(out))
`;
const r = spawnSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8' });
const line = (r.stdout || '').split('\n').find((l) => l.startsWith('PROBE'));
assert.ok(line, 'the probe printed no result: ' + ((r.stdout || '') + (r.stderr || '')).slice(0, 900));
const c = JSON.parse(line.slice(5));

// 1. The rename is one path, the new one, and nothing that looks like the tail of a filename.
assert.deepEqual(c.renamed, ['public/app-2.0cc4fa7fa8.js'],
  'a renamed file is not reported once by its new path: ' + JSON.stringify(c.renamed));
for (const p of c.renamed) {
  assert.ok(!p.startsWith('-'), 'a path arrived with the status read into it: ' + p);
  assert.ok(p.startsWith('public/'), 'a path arrived that is not a path in the tree: ' + p);
}

// 2. ACCEPT: a delete and an add are still two paths.
assert.deepEqual(c.deleted, ['public/app-new.js', 'public/app-old.js'],
  'a delete plus an add is not two paths: ' + JSON.stringify(c.deleted));

// 3. ACCEPT: an ordinary modification is still one path.
assert.deepEqual(c.modified, ['src/a.js'], 'a modification is not one path: ' + JSON.stringify(c.modified));

console.log('PASS a rename is one change by its new path, a delete plus an add is two, and a modification is one');
