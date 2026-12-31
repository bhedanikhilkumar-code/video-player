const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'manifest-stable-'));
fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
for (const f of ['check-bundles.sh', 'check-bundle-cache-bust.py']) {
  fs.copyFileSync(path.join(root, 'scripts', f), path.join(dir, 'scripts', f));
}
const crypto = require('node:crypto');
const twoBody = 'var two = 2;\n';
const twoHash = crypto.createHash('sha1').update(twoBody).digest('hex').slice(0, 10);
const twoName = 'app-2.' + twoHash + '.js';
fs.writeFileSync(path.join(dir, 'index.html'),
  '<script src="app-1.js"></script>\n<script src="' + twoName + '"></script>\n');
fs.writeFileSync(path.join(dir, 'app-1.js'), 'var stable = 1;\n');
fs.writeFileSync(path.join(dir, twoName), twoBody);
fs.writeFileSync(path.join(dir, 'sw.js'), 'var CACHE = "vp-shell-v38";\n');
fs.writeFileSync(path.join(dir, 'scripts', 'bundles.manifest'), twoName + ' ' + twoHash + '\n');
const run = spawnSync('sh', [path.join(dir, 'scripts', 'check-bundles.sh'), dir], { cwd: dir, encoding: 'utf8' });
assert.equal(run.status, 0, 'a stable bundle is not owed a manifest line: ' + (run.stderr || run.stdout).slice(-400));
assert.match(run.stdout + run.stderr, /app bundle\(s\) named by index\.html/, 'and the check still runs');
console.log('ok - a stable bundle is checked by its bytes, not by a manifest line');
