// GUARD-BUDGET: 30 s
// Round 14897 (w13), from main and w16's 14855: when the re-apply resets the version and the reestablish step declines, the
// write happens anyway.
//
// Inside the lock, land.py's own "moved the tree to <new base>" step takes package.json back to the new base's version. The
// reestablish step declines to write when the allocated and the claimed version differ - a guard about WHICH number, not about
// writing at all - so the tree sat at its base's version and the landing stopped for a write nobody made.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r14897-'));
const driver = path.join(dir, 'drive.py');
fs.writeFileSync(driver, [
  'import sys',
  'sys.path.insert(0, ' + JSON.stringify(path.join(ROOT, 'scripts')) + ')',
  'import land',
  "land.token = lambda: 'probe'",
  "land._CLAIMED_VERSION = 'v118.9'",
  "land._ALLOCATED_VERSION = 'v118.8'",   // the mismatch that makes the reestablish step decline
  "land._DECLARES_VERSION = True",
  "land._FILES = ['index.html', 'package.json']",
  "land.package_version_key_at = lambda root, base: '118.6.0'",
  'try:',
  '    got = land.version_after_reapply(' + JSON.stringify(dir) + ", 'base', ['index.html', 'package.json'], [], [], 'v118.9')",
  "    print('GOT', got)",
  'except SystemExit as e:',
  "    print('STOPPED', e.code)",
  ''
].join('\n'));
// The tree the in-lock re-apply leaves behind: its new base's version.
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'probe', version: '118.6.0' }, null, 2) + '\n');

const out = execFileSync('python3', [driver], { encoding: 'utf8' });
const version = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version;
assert.equal(version, '118.9.0',
  'a tree the re-apply put back on its base version must carry the number this landing publishes, even when the reestablish '
  + 'step declines to write it - otherwise the merge carries the base version and the number is spent with no tag. The probe '
  + 'said: ' + out.trim());
assert.doesNotMatch(out, /STOPPED/, 'and the landing must not stop for a write it can make itself: ' + out.trim());

console.log('ok - the version is written even when the reestablish step declines');
