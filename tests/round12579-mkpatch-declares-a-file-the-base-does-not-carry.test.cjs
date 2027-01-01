// Round 12579 (worker 4): a file the round adds got no declaration at all, because mkpatch's BASEFILE branch needs a base blob
// and a new file has none - so the finish refused for a missing base hash and the lane was told its tree was wrong.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const mkpatch = path.join(root, 'scripts', 'mkpatch.py');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mkpatch-newfile-'));
const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8' });

git('init', '-q');
git('config', 'user.email', 'w4@example.invalid');
git('config', 'user.name', 'worker 4');
fs.writeFileSync(path.join(dir, 'kept.txt'), 'base\n');
git('add', '.');
git('commit', '-qm', 'base');
const base = git('rev-parse', 'HEAD').trim();

fs.writeFileSync(path.join(dir, 'added.txt'), 'new file\n');
const out = path.join(dir, 'patch-9999.py');
execFileSync('python3', [mkpatch, out, base, 'added.txt'], { cwd: dir, encoding: 'utf8' });
const written = fs.readFileSync(out, 'utf8');

assert.match(written, /^WHOLEFILE_0 = "added\.txt absent [0-9a-f]{64}"$/m,
  'a file the base does not carry is declared whole: ' + written.split('\n').slice(0, 4).join(' | '));
console.log('PASS a file the base does not carry is declared whole, not left out');
