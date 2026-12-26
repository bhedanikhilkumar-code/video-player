// Round w13: the absent pair for a retired file comes from the base the landing gates against.
//
// Three lanes hit the same abort - the patch module does not declare the deletion of app-1.<hash>.js, so the gate has no hash pair
// to authorise the removal - and the hash changed with every attempt, because the bundle's name follows its content and the content
// follows the base. The lane's prep wrote the pair for the base it prepared on; the landing gated against a newer one.
//
// This is that shape: a module carrying a stale pair, a base whose blob differs, and the pair the lander writes afterwards.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const LAND = path.join(ROOT, 'scripts', 'land.py');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vp-absent-'));
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
git('init', '-q');
git('config', 'user.email', 'g@x');
git('config', 'user.name', 'guard');
fs.mkdirSync(path.join(dir, 'scripts'));
fs.copyFileSync(path.join(ROOT, 'scripts', 'mkpatch.py'), path.join(dir, 'scripts', 'mkpatch.py'));
fs.writeFileSync(path.join(dir, 'app-1.14aa991c94.js'), 'the old bundle\n');
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
git('add', '-A');
git('commit', '-qm', 'base');
const base = git('rev-parse', 'HEAD').trim();
const realSha = git('rev-parse', base + ':app-1.14aa991c94.js').trim();

// The lane's module, written against an older base: its pair names a blob this base does not have.
const modPath = path.join(dir, 'mod.py');
fs.writeFileSync(modPath, 'WHOLEFILE_3 = "app-1.14aa991c94.js ' + 'b'.repeat(40) + ' absent"\n');

// The landing's tree retires the bundle.
fs.unlinkSync(path.join(dir, 'app-1.14aa991c94.js'));
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<!-- relink -->\n');

const probe = `
import importlib.util
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
m.refresh_patch_module(${JSON.stringify(dir)}, ${JSON.stringify(base)}, ['index.html'], ['app-1.14aa991c94.js'],
                       ${JSON.stringify(modPath)})
`;
const r = spawnSync('python3', ['-c', probe], { cwd: ROOT, encoding: 'utf8' });
const out = (r.stdout || '') + (r.stderr || '');
assert.strictEqual(r.status, 0, 'the module was rebuilt and the pair written: ' + out.slice(-400));

const text = fs.readFileSync(modPath, 'utf8');
assert.match(text, new RegExp('WHOLEFILE_\\d+ = "app-1\\.14aa991c94\\.js ' + realSha + ' absent"'),
  'the pair names the blob this base really has:\n' + text.slice(-400));
assert.doesNotMatch(text, new RegExp('b'.repeat(40)), 'and the stale pair is gone:\n' + text.slice(-400));
assert.match(out, /declared the deletion of app-1\.14aa991c94\.js from this base/,
  'and the landing says so:\n' + out);

console.log('PASS the absent pair comes from the landing own base');
