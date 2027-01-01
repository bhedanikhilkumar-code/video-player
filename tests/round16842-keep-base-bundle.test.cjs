// GUARD-BUDGET: 20 s - three scratch trees and three shell runs; under a second measured here.
// Round 16842 (w13), from main and w24's abort: a test-only prep must leave exactly the bundle the base's
// index.html names.
//
// A bundle prep sweeps stray app-1.*.js itself, so a bundle round never carries two. A test-only prep writes only
// under tests/, so any bundle the tree holds stays and the landing dies with "the tree carries 2 bundles numbered
// app-1" - the abort w24 hit today. scripts/keep-base-bundle.sh is the first line of a test-only prep, and this
// guard proves it does the two things it claims: it removes the strays, and it refuses when the base names a
// bundle the tree does not have.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const HELPER = path.join(ROOT, 'scripts', 'keep-base-bundle.sh');
const git = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();

function scratch(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'keep-bundle-'));
  fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
  fs.copyFileSync(HELPER, path.join(dir, 'scripts', 'keep-base-bundle.sh'));
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), body);
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.email', 'guard@example.invalid');
  git(dir, 'config', 'user.name', 'guard');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  return dir;
}

function run(dir, base) {
  const out = spawnSync('sh', ['scripts/keep-base-bundle.sh', base], { cwd: dir, encoding: 'utf8' });
  return { status: out.status, text: String(out.stdout || '') + String(out.stderr || '') };
}

// 1. Two stray bundles: both go, the base's stays.
const withStrays = scratch({
  'index.html': '<script src="app-1.aaa.js"></script>\n',
  'app-1.aaa.js': '// the base bundle\n',
});
fs.writeFileSync(path.join(withStrays, 'app-1.bbb.js'), '// a stray\n');
fs.writeFileSync(path.join(withStrays, 'app-1.ccc.js'), '// another stray\n');
const swept = run(withStrays, 'HEAD');
assert.equal(swept.status, 0, 'the sweep must succeed when the base bundle is present: ' + swept.text.slice(-400));
assert.deepEqual(fs.readdirSync(withStrays).filter((f) => f.startsWith('app-1.')).sort(), ['app-1.aaa.js'],
  'exactly the bundle the base names must be left: ' + fs.readdirSync(withStrays).join(', '));
assert.match(swept.text, /removed the stray app-1\.bbb\.js/,
  'the prep output must say what it removed: ' + swept.text.slice(-400));

// 2. The base names a bundle the tree does not have: refuse, do not sweep and pretend.
const missing = scratch({ 'index.html': '<script src="app-1.aaa.js"></script>\n' });
const refused = run(missing, 'HEAD');
assert.equal(refused.status, 1,
  'a tree without the bundle its base names must fail the prep, not land a page that cannot load: ' + refused.text.slice(-400));
assert.match(refused.text, /names app-1\.aaa\.js and this tree does not have it/, refused.text.slice(-400));

// 3. A tree with no bundles at all and a base that names none: nothing to do, and that is not a failure.
const clean = scratch({ 'index.html': '<!doctype html>\n<html><body>\n</body></html>\n' });
const quiet = run(clean, 'HEAD');
assert.equal(quiet.status, 0, 'a tree with no bundle and a base that names none must pass: ' + quiet.text.slice(-400));

console.log('round 16842: a test-only prep leaves exactly the bundle the base names, and refuses when it is missing');
