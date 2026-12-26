// GUARD-BUDGET: 5 s - measured 0.1 s in this box's own pool on 2026-12-26, plus margin.
// Round w13: the gate is asked about the commit the landing will make, not the worktree it leaves behind.
//
// prepush-check.sh decides a declared-absent file on the commit when it is given one and on the worktree otherwise, and the
// landing commits through the API - so a round that retires a bundle was judged on a worktree that still held the file, and
// every line of it came back as "unauthored removal". w10's 14327 stopped twice on this.
//
// This asserts what the gate will actually be told: a commit built from a tree where the file is gone, in which the file is
// absent and the deletion is carried. It is not a sentence about the change; it is the answer the gate reads.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-gatecommit-'));
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'g@x');
git('config', 'user.name', 'guard');
fs.writeFileSync(path.join(dir, 'bundle.js'), 'the retired bundle\n');
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
git('add', '-A');
git('commit', '-qm', 'base');

// The landing retires the bundle: the file is gone from the tree it will commit.
fs.unlinkSync(path.join(dir, 'bundle.js'));
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<!-- new -->\n');

const probe = `
import importlib.util, sys
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
sha = m.local_tree_commit(${JSON.stringify(dir)})
print(sha or '')
`;
const r = spawnSync('python3', ['-c', probe], { cwd: ROOT, encoding: 'utf8' });
const sha = (r.stdout || '').trim().split('\n').pop();
assert.strictEqual(r.status, 0, 'the commit is built: ' + (r.stdout || '') + (r.stderr || ''));
assert.match(sha, /^[0-9a-f]{40}$/, 'the helper returns a commit sha:\n' + (r.stdout || '') + (r.stderr || ''));

const present = spawnSync('git', ['cat-file', '-e', sha + ':bundle.js'], { cwd: dir, encoding: 'utf8' });
assert.notStrictEqual(present.status, 0, 'the commit the gate is given does NOT carry the retired file');

const names = execFileSync('git', ['show', '--name-only', '--format=', sha], { cwd: dir, encoding: 'utf8' });
assert.match(names, /bundle\.js/, 'and the commit carries the deletion, which is what the gate audits:\n' + names);

const kept = spawnSync('git', ['cat-file', '-e', sha + ':index.html'], { cwd: dir, encoding: 'utf8' });
assert.strictEqual(kept.status, 0, 'while a file the round keeps is in it');

// And the gate is actually given it.
const src = fs.readFileSync(LAND, 'utf8');
assert.match(src, /\['--commit', gate_commit\]/, 'the gate command carries the commit');

console.log('PASS the gate is asked about the commit the landing will make');
