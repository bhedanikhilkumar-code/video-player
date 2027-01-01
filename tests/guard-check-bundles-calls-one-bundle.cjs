const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bundles-two-'));
fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
for (const f of ['check-bundles.sh', 'check-one-bundle-per-number.sh', 'check-bundle-cache-bust.py']) {
  fs.copyFileSync(path.join(root, 'scripts', f), path.join(dir, 'scripts', f));
}
fs.writeFileSync(path.join(dir, 'app-1.js'), 'var one = 1;\n');
fs.writeFileSync(path.join(dir, 'app-1.aaaaaaaaaa.js'), 'var one = 1;\n');
fs.writeFileSync(path.join(dir, 'index.html'), '<script src="app-1.js"></script>\n');
fs.writeFileSync(path.join(dir, 'scripts', 'bundles.manifest'), 'app-1.aaaaaaaaaa.js aaaaaaaaaa\n');
const r = spawnSync('sh', [path.join(dir, 'scripts', 'check-bundles.sh'), dir], { cwd: dir, encoding: 'utf8' });
const out = String(r.stdout || '') + String(r.stderr || '');
assert.equal(r.status, 1, 'a tree with two bundles for one number fails the build check: ' + out.slice(-300));
assert.match(out, /2 bundles numbered app-1/, 'and names the number: ' + out.slice(-300));
console.log('ok - check-bundles refuses two bundles for one number');
