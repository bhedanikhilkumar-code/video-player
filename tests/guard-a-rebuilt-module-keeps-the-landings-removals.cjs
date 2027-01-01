// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rl49-'));
const run = (a, cwd) => execFileSync(a[0], a.slice(1), { cwd, encoding: 'utf8' });
run(['git', 'init', '-q'], tmp);
run(['git', 'config', 'user.email', 'g@example.com'], tmp);
run(['git', 'config', 'user.name', 'g'], tmp);
fs.writeFileSync(path.join(tmp, 'index.html'), '<html>\n</html>\n');
fs.writeFileSync(path.join(tmp, 'package.json'), '{\n  "name": "vp",\n  "version": "275.6.0"\n}\n');
run(['git', 'add', '-A'], tmp);
run(['git', 'commit', '-qm', 'base'], tmp);
const base = run(['git', 'rev-parse', 'HEAD'], tmp).trim();
fs.mkdirSync(path.join(tmp, 'scripts'), { recursive: true });
fs.copyFileSync(path.join(root, 'scripts', 'mkpatch.py'), path.join(tmp, 'scripts', 'mkpatch.py'));
const mod = path.join(tmp, 'mod.py');
const versionLine = '  "version": "275.2.0",';
fs.writeFileSync(mod, 'import base64, io, os\nREMOVED_BY_LANDING = r"""\n' + versionLine + '\n"""\n');
const probe = [
  'import sys',
  "sys.path.insert(0, 'scripts')",
  'import land',
  "land.refresh_patch_module('" + tmp + "', '" + base + "', ['index.html'], [], '" + mod + "')",
  "text = open('" + mod + "', encoding='utf-8').read()",
  'assert ' + JSON.stringify(versionLine) + ' in text, "the version line the landing removed survives the rebuild: " + text[-300:]',
  "print('ok')"
].join('\n');
const res = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(res, /ok/, 'the probe must complete');
console.log('ok - a rebuilt module keeps the landings removals');
