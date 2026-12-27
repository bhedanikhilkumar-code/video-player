// Round w13: inside the lock the module is rebuilt from the tree the landing will gate.
//
// Every refusal of tonight is one sentence in different words - "the patch module writes rounds/NUMBERS.md from a base that is
// not this tip", "docs/lane-notes.md declares c954cc88, tip holds ca9e0c54", "the version went back" - because the lane builds
// its module against the base it started from and the lock hands the round a newer one. The lander rebuilds it where the base
// moves.
//
// This asserts the module's own declaration: after the tree changes, the WHOLEFILE result hash the module carries is the hash
// of the file as the tree now holds it, and its base hash is the base's. A module that still names the old bytes fails.
const assert = require('node:assert');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-modrefresh-'));
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'g@x');
git('config', 'user.name', 'guard');
fs.writeFileSync(path.join(dir, 'a.js'), 'one\n');
fs.writeFileSync(path.join(dir, 'package.json'), '{"name":"x","version":"1.0.0"}\n');
git('add', '-A');
git('commit', '-qm', 'base');
const base = git('rev-parse', 'HEAD').trim();

// The lane's module, built against the base, while the tree still held "one".
fs.mkdirSync(path.join(dir, 'scripts'));
fs.copyFileSync(path.join(ROOT, 'scripts', 'mkpatch.py'), path.join(dir, 'scripts', 'mkpatch.py'));
const modulePath = path.join(dir, 'mod.py');
execFileSync('python3', [path.join(ROOT, 'scripts', 'mkpatch.py'), modulePath, base, 'a.js'], { cwd: dir, encoding: 'utf8' });
const stale = fs.readFileSync(modulePath, 'utf8');
const oneHash = crypto.createHash('sha256').update('one\n').digest('hex');
const twoHash = crypto.createHash('sha256').update('two\n').digest('hex');
assert.match(stale, new RegExp(oneHash), 'the module the lane brought names the base bytes:\n' + stale.slice(0, 400));

// The lock's newer base re-applies the change: the tree now holds "two".
fs.writeFileSync(path.join(dir, 'a.js'), 'two\n');

const probe = `
import importlib.util
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m.refresh_patch_module(${JSON.stringify(dir)}, ${JSON.stringify(base)}, ['a.js'], [], ${JSON.stringify(modulePath)})
`;
const r = spawnSync('python3', ['-c', probe], { cwd: ROOT, encoding: 'utf8' });
assert.strictEqual(r.status, 0, 'the module is rebuilt: ' + (r.stdout || '') + (r.stderr || ''));

const fresh = fs.readFileSync(modulePath, 'utf8');
assert.match(fresh, new RegExp(twoHash), 'the module now declares the file as this tree holds it:\n' + fresh.slice(0, 400));
assert.match(fresh, new RegExp('WHOLEFILE_0 = "a.js ' + oneHash), 'and its base hash is still the base\'s:\n' + fresh.slice(0, 400));

console.log('PASS inside the lock the module is rebuilt from the tree the landing will gate');
