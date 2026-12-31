// GUARD-BUDGET: 60 s
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rb42-'));
const run = (a, cwd) => execFileSync(a[0], a.slice(1), { cwd, encoding: 'utf8' });
run(['git', 'init', '-q'], tmp);
run(['git', 'config', 'user.email', 'g@example.com'], tmp);
run(['git', 'config', 'user.name', 'g'], tmp);
const oldTag = '<script src="app-1.bfd7115bfd.js"></script>';
fs.writeFileSync(path.join(tmp, 'index.html'), '<html>\n' + oldTag + '\n</html>\n');
fs.writeFileSync(path.join(tmp, 'app-1.bfd7115bfd.js'), 'var a = 1;\n');
run(['git', 'add', '-A'], tmp);
run(['git', 'commit', '-qm', 'base'], tmp);
const base = run(['git', 'rev-parse', 'HEAD'], tmp).trim();
fs.mkdirSync(path.join(tmp, 'scripts'), {recursive: true});
fs.copyFileSync(path.join(root, 'scripts', 'mkpatch.py'), path.join(tmp, 'scripts', 'mkpatch.py'));
const mod = path.join(tmp, 'mod.py');
fs.writeFileSync(mod, 'import base64, io, os\nREMOVED = r"""\n' + oldTag + '\n"""\n');
const probe = [
  'import sys',
  "sys.path.insert(0, 'scripts')",
  'import land',
  "land.refresh_patch_module('" + tmp + "', '" + base + "', ['index.html'], ['app-1.bfd7115bfd.js'], '" + mod + "')",
  "text = open('" + mod + "', encoding='utf-8').read()",
  "assert " + JSON.stringify(oldTag) + " in text, 'the rebuilt module keeps the dropped tag: ' + text[-300:]",
  "print('ok')"
].join('\n');
const res = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(res, /ok/, 'the probe must complete');
console.log('ok - a rebuilt module keeps the removals');
