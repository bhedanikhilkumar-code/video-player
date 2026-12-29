// Round w13: the commit the gate is handed carries the round's deletions.
//
// 14360 gave the gate the commit the landing will make. w8's 14362 showed it wrong for a bundle relink: the round retires
// app-1.14aa991c94.js through --delete, the landing commits that deletion through the API, and the file stays on disk - so
// `git add -A` sees it present and the gate answers "the worktree has changes the commit 158f937f does not contain".
//
// This is that exact shape: the retired bundle is still on disk, the round's delete list names it, and the commit the gate
// reads must not carry it while still carrying the deletion.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-gatedel-'));
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'g@x');
git('config', 'user.name', 'guard');
fs.writeFileSync(path.join(dir, 'app-1.14aa991c94.js'), 'the old bundle\n');
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
git('add', '-A');
git('commit', '-qm', 'base');

// The relink: a new bundle is written, the old one is retired through --delete and stays on disk, exactly as a landing does.
fs.writeFileSync(path.join(dir, 'app-1.1e81376b4b.js'), 'the new bundle\n');
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<!-- new bundle -->\n');

const probe = `
import importlib.util
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m._DELETE = ['app-1.14aa991c94.js']
print(m.local_tree_commit(${JSON.stringify(dir)}) or '')
`;
const r = spawnSync('python3', ['-c', probe], { cwd: ROOT, encoding: 'utf8' });
const sha = (r.stdout || '').trim().split('\n').pop();
assert.strictEqual(r.status, 0, 'the commit is built: ' + (r.stdout || '') + (r.stderr || ''));
assert.match(sha, /^[0-9a-f]{40}$/, 'a commit sha comes back:\n' + (r.stdout || '') + (r.stderr || ''));

const old = spawnSync('git', ['cat-file', '-e', sha + ':app-1.14aa991c94.js'], { cwd: dir, encoding: 'utf8' });
assert.notStrictEqual(old.status, 0, 'the commit does NOT carry the retired bundle, even though it is still on disk');

const names = execFileSync('git', ['show', '--name-only', '--format=', sha], { cwd: dir, encoding: 'utf8' });
assert.match(names, /app-1\.14aa991c94\.js/, 'and it carries the deletion, which is what the gate audits:\n' + names);

const fresh = spawnSync('git', ['cat-file', '-e', sha + ':app-1.1e81376b4b.js'], { cwd: dir, encoding: 'utf8' });
assert.strictEqual(fresh.status, 0, 'while the bundle the round adds is in it');

// And the module a round hands in is a LIST, which refresh_patch_module used to pass straight to os.path.exists - the
// TypeError that killed every re-prep inside the lock (w16's 14353). It takes the first module and leaves the rest alone.
const listProbe = `
import importlib.util
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(repr(m.refresh_patch_module(${JSON.stringify('DIR')}, ${JSON.stringify('0' * 40)}, ['a.js'], [], ['/nope/mod.py'])))
`;
const lp = spawnSync('python3', ['-c', listProbe.replace('"DIR"', JSON.stringify(dir))], { cwd: ROOT, encoding: 'utf8' });
assert.strictEqual(lp.status, 0, 'a module handed in as a list does not crash: ' + (lp.stdout || '') + (lp.stderr || ''));

// w8's shape exactly: the module declares the retired bundle absent in its own line, the worktree still holds the file, and no
// --delete reaches the builder. The commit must still not carry it.
const modPath = path.join(dir, 'round-mod.py');
fs.writeFileSync(modPath, 'WHOLEFILE_9 = "app-1.14aa991c94.js ' + 'a'.repeat(64) + ' absent"\n');
const modProbe = `
import importlib.util
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m._DELETE = []
print(m.local_tree_commit(${JSON.stringify(dir)}, m.module_absent_paths([${JSON.stringify(modPath)}])) or '')
`;
const mp = spawnSync('python3', ['-c', modProbe], { cwd: ROOT, encoding: 'utf8' });
const modSha = (mp.stdout || '').trim().split('\n').pop();
assert.strictEqual(mp.status, 0, 'the module declaration is read and the commit built: ' + (mp.stdout || '') + (mp.stderr || ''));
assert.match(modSha, /^[0-9a-f]{40}$/, 'a commit comes back:\n' + mp.stdout);
const inMod = spawnSync('git', ['cat-file', '-e', modSha + ':app-1.14aa991c94.js'], { cwd: dir, encoding: 'utf8' });
assert.notStrictEqual(inMod.status, 0, 'the commit built from the module own absent line does not carry the bundle');
const modNames = execFileSync('git', ['show', '--name-status', '--format=', modSha], { cwd: dir, encoding: 'utf8' });
assert.match(modNames, /app-1\.14aa991c94\.js/, 'and it carries the deletion:\n' + modNames);

console.log('PASS the commit the gate is handed carries the round\'s deletions');
