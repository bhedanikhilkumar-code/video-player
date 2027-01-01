// GUARD-BUDGET: 5 s - measured 0.1 s in this box's own pool on 2026-12-26, plus margin.
// Round 12439 (worker 4), from main and w11: mkpatch emitted BASEFILE_* for the old bundle a bundle round deletes, and the gate
// wants WHOLEFILE_n with "absent" as the result hash for a file that is gone. land.py warns about it on every bundle round that
// retires its old name - every bundle round - and a warning on a class that always fires is a refusal waiting for a wall.
//
// The guard runs mkpatch itself on a fixture repo whose round deletes a file, then reads the module back with the same reader the
// gate uses.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mkpatch-del-'));
const work = path.join(dir, 'work');
fs.mkdirSync(work, { recursive: true });
const git = (...a) => execFileSync('git', a, { cwd: work, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'test@example.invalid');
git('config', 'user.name', 'mkpatch test');
// A bundle round: the old name exists in the base, the round deletes it and writes the new one.
fs.writeFileSync(path.join(work, 'app-1.aaaaaaaaaa.js'), 'console.log("old");\n');
fs.writeFileSync(path.join(work, 'index.html'), '<script src="app-1.aaaaaaaaaa.js"></script>\n');
git('add', '-A');
git('commit', '-q', '-m', 'base');
const base = git('rev-parse', 'HEAD').trim();
fs.unlinkSync(path.join(work, 'app-1.aaaaaaaaaa.js'));
fs.writeFileSync(path.join(work, 'app-1.bbbbbbbbbb.js'), 'console.log("new");\n');
fs.writeFileSync(path.join(work, 'index.html'), '<script src="app-1.bbbbbbbbbb.js"></script>\n');
fs.copyFileSync(path.join(root, 'scripts', 'mkpatch.py'), path.join(work, 'mkpatch.py'));
const mod = path.join(work, 'patch.py');
const run = spawnSync('python3', ['mkpatch.py', mod, base, 'app-1.aaaaaaaaaa.js', 'app-1.bbbbbbbbbb.js', 'index.html'],
  { cwd: work, encoding: 'utf8' });
assert.equal(run.status, 0, 'mkpatch ran: ' + (run.stdout || '') + (run.stderr || ''));
const text = fs.readFileSync(mod, 'utf8');
const lines = text.split('\n').filter((l) => /^(BASE|WHOLE)FILE_/.test(l));
const oldDecl = lines.filter((l) => l.includes('app-1.aaaaaaaaaa.js'));
assert.equal(oldDecl.length, 1, 'the deleted file is declared once, not twice: ' + JSON.stringify(oldDecl));
assert.match(oldDecl[0], /^WHOLEFILE_\d+ = "app-1\.aaaaaaaaaa\.js [0-9a-f]{64} absent"$/,
  'and as the pair with absent as the result: ' + oldDecl[0]);
// The gate's own reader, from land.py: it must see the pair and not a bare base hash for the deleted file.
const read = spawnSync('python3', ['-c',
  'import sys; sys.path.insert(0, ' + JSON.stringify(path.join(root, 'scripts')) + '); import land; '
  + 'print(repr(land._declared_hashes([' + JSON.stringify(mod) + '])))'], { encoding: 'utf8' });
assert.equal(read.status, 0, 'the gate reader ran: ' + (read.stdout || '') + (read.stderr || ''));
assert.match(read.stdout, /app-1\.aaaaaaaaaa\.js': '[0-9a-f]{64}'/, 'the gate reads the deleted file as a pair: ' + read.stdout);

console.log('PASS mkpatch declares a deleted file as a whole-file pair with absent, and the gate reads it that way');
