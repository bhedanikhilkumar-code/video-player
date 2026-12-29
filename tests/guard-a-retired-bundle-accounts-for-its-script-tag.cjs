// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rb41-'));
const run = (a, cwd) => execFileSync(a[0], a.slice(1), { cwd, encoding: 'utf8' });
run(['git', 'init', '-q'], tmp);
run(['git', 'config', 'user.email', 'g@example.com'], tmp);
run(['git', 'config', 'user.name', 'g'], tmp);
const oldTag = '<script src="app-1.bfd7115bfd.js"></script>';
fs.writeFileSync(path.join(tmp, 'index.html'), '<html>\n' + oldTag + '\n<p>keep me</p>\n</html>\n');
fs.writeFileSync(path.join(tmp, 'app-1.bfd7115bfd.js'), 'var a = 1;\n');
run(['git', 'add', '-A'], tmp);
run(['git', 'commit', '-qm', 'base'], tmp);
const base = run(['git', 'rev-parse', 'HEAD'], tmp).trim();
// the relink: the old tag goes, the old bundle is deleted, a new bundle arrives
fs.writeFileSync(path.join(tmp, 'index.html'), '<html>\n<script src="app-1.9999999999.js"></script>\n<p>keep me</p>\n</html>\n');
fs.unlinkSync(path.join(tmp, 'app-1.bfd7115bfd.js'));
fs.writeFileSync(path.join(tmp, 'app-1.9999999999.js'), 'var b = 2;\n');
const oldSha = run(['git', 'rev-parse', 'HEAD:app-1.bfd7115bfd.js'], tmp).trim();
const mod = path.join(tmp, 'mod.py');
fs.writeFileSync(mod, [
  'import base64, io, os',
  'WHOLEFILE_0 = "index.html ' + run(['git', 'rev-parse', 'HEAD:index.html'], tmp).trim() + ' deadbeef"',
  'WHOLEFILE_1 = "app-1.bfd7115bfd.js ' + oldSha + ' absent"',
  'WHOLEFILE_2 = "app-1.9999999999.js absent deadbeef"',
  ''
].join('\n'));
const probe = `
import sys
sys.path.insert(0, 'scripts')
import land
out = land.wholefile_removals_unaccounted('${tmp}', '${base}', ['${mod}'])
assert out == [], 'a dropped tag naming a bundle the module deletes is accounted for: ' + repr(out)
print('ok')
`;
const res = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(res, /ok/, 'the probe must complete');
console.log('ok - a retired bundle accounts for its script tag');
