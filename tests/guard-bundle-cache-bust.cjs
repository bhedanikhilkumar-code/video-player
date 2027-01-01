const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync, execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts/check-bundle-cache-bust.py');
assert.ok(fs.existsSync(script), 'the check exists');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cache-bust-'));
const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
git('init', '-q', '-b', 'main');
git('config', 'user.email', 'g@example.invalid');
git('config', 'user.name', 'g');
fs.mkdirSync(path.join(dir, 'scripts'));
fs.copyFileSync(script, path.join(dir, 'scripts', 'check-bundle-cache-bust.py'));
fs.writeFileSync(path.join(dir, 'app-1.js'), 'var a = 1;\n');
fs.writeFileSync(path.join(dir, 'sw.js'), 'var CACHE = "vp-shell-v38";\n');
git('add', '-A');
git('commit', '-qm', 'base');
git('update-ref', 'refs/remotes/origin/main', 'HEAD');
const run = () => spawnSync('python3', [path.join(dir, 'scripts', 'check-bundle-cache-bust.py'), '--base', 'origin/main'],
  { cwd: dir, encoding: 'utf8' });

const same = run();
assert.equal(same.status, 0, 'an unchanged bundle passes: ' + same.stderr);

fs.writeFileSync(path.join(dir, 'app-1.js'), 'var a = 2;\n');
const stale = run();
assert.equal(stale.status, 1, 'a changed bundle without a cache bump is refused');
assert.match(stale.stderr, /vp-shell-v38 to vp-shell-v39/, 'and the remedy names the exact bump: ' + stale.stderr);

fs.writeFileSync(path.join(dir, 'sw.js'), 'var CACHE = "vp-shell-v39";\n');
const bumped = run();
assert.equal(bumped.status, 0, 'a changed bundle with the cache moved passes: ' + bumped.stderr);
console.log('ok - a changed bundle needs the shell cache to move with it');
