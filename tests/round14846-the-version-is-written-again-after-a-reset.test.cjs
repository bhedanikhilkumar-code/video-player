// GUARD-BUDGET: 30 s
// Round 14810 (w13), from main and w5's 14801: the version is written again on every re-apply, not only the first.
//
// A landing that loses its merge to a moved base re-preps the tree - and a prep starts with `git reset --hard "$VP_BASE"`.
// The first attempt wrote the version before that; the retry wrote the row again and not the version, so 14801 allocated
// v114.7, committed 114.5.0, and cut no tag. Round 14792 fixed the first path; this is the retry's.
//
// The guard puts the tree back the way a prep leaves it (the base's version) and asks the same function the retry calls: the
// version this landing allocated must come back, and be read back from the tree.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r14810-'));
const sh = (cmd, args) => execFileSync(cmd, args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

sh('git', ['init', '-q', '.']);
sh('git', ['config', 'user.email', 'guard@example.invalid']);
sh('git', ['config', 'user.name', 'guard']);
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'probe', version: '114.5.0' }, null, 2) + '\n');
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'scripts', 'mkpatch.py'), path.join(dir, 'scripts', 'mkpatch.py'));
sh('git', ['add', '-A']);
sh('git', ['commit', '-qm', 'Round 90030 (w1): the base the retry resets to']);
const base = sh('git', ['rev-parse', 'HEAD']).trim();

const driver = path.join(dir, 'drive.py');
fs.writeFileSync(driver, [
  'import sys',
  'sys.path.insert(0, ' + JSON.stringify(path.join(ROOT, 'scripts')) + ')',
  'import land',
  'land._DECLARES_VERSION = True',
  "land._FILES = ['index.html', 'package.json']",
  'land._TOOLING = False',
  "land._CLAIMED_VERSION = 'v114.7'",
  "land._ALLOCATED_VERSION = 'v114.7'",
  "print('FIRST', land.version_after_reapply(" + JSON.stringify(dir) + ", sys.argv[1], ['index.html', 'package.json'], [], [], 'v114.7'))",
  '',
  ''
].join('\n'));

// First attempt: the tree carries the base's version and the landing has allocated the next one.
const first = sh('python3', [driver, base]);
assert.match(first, /FIRST package\.json/, 'the first attempt writes the version and names the file it wrote');
assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version, '114.7.0');

// The retry: a prep resets the tree to its base, which is exactly what took the write in 14801.
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'probe', version: '114.5.0' }, null, 2) + '\n');
const second = sh('python3', [driver, base]);
assert.match(second, /FIRST package\.json/, 'the retry writes it again - the same call the retry path makes');
assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version, '114.7.0',
  'after a re-apply reset the tree must carry the version this landing allocated, or the retry merges the base\'s version and '
  + 'the number is spent with no tag');

console.log('ok - the version is written again after a re-apply reset');
