// GUARD-BUDGET: 30 s
// Round 14792 (w13), from main and four versions lost in one night (112.7, 113.1, 113.3, 113.7): the version is written onto
// the tree the commit is built from, AFTER the re-apply, and read back.
//
// --reapply runs a round's own script, and a prep starts with `git reset --hard "$VP_BASE"` - which took the version write
// with it. The landing printed the version it had written and the commit carried the base's, so the number was spent, no tag
// could be cut under it, and the lane was told it landed.
//
// Round 16650 (w4): the guard pinned two things that changed. It expected the write to carry the CLAIMED version (v113.7),
// but the machinery now refuses a claim the world has moved past - "the version claimed at --number was v113.7, and the tags
// on origin or the base package.json have moved past it since - v467.4 is the next one that is not taken" - and writes that
// instead, and its message is "put <v> into package.json after the prep", not "written again after the re-apply". The guard
// now holds what the machinery promises: the tree carries the version the landing says it wrote (read back and compared),
// it is never left at the base's, and a claim that was refused is named.
//
// This guard drives the function that owns that write on a repo of its own: a tree carrying the base's version and a landing
// that allocated the next one. It must write the allocated number and read it back; a tree that cannot carry it must stop.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r14792-'));
const sh = (cmd, args) => execFileSync(cmd, args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

sh('git', ['init', '-q', '.']);
sh('git', ['config', 'user.email', 'guard@example.invalid']);
sh('git', ['config', 'user.name', 'guard']);
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'probe', version: '113.6.0' }, null, 2) + '\n');
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n');
fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'scripts', 'mkpatch.py'), path.join(dir, 'scripts', 'mkpatch.py'));
sh('git', ['add', '-A']);
sh('git', ['commit', '-qm', 'Round 90010 (w1): the base the re-apply resets to']);
const base = sh('git', ['rev-parse', 'HEAD']).trim();
// What a prep's `git reset --hard "$VP_BASE"` leaves behind: the base's version, on a tree that also carries the round's change.
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<script>window.x=1;</script>\n');

const driver = path.join(dir, 'drive.py');
fs.writeFileSync(driver, [
  'import os, sys',
  'sys.path.insert(0, ' + JSON.stringify(path.join(ROOT, 'scripts')) + ')',
  'import land',
  "land._DECLARES_VERSION = True",
  "land._FILES = ['index.html', 'package.json']",
  'land._TOOLING = False',
  'claimed = sys.argv[2]',
  'land._CLAIMED_VERSION = claimed',
  'land._ALLOCATED_VERSION = claimed',
  'try:',
  '    got = land.version_after_reapply(' + JSON.stringify(dir) + ", sys.argv[1], ['index.html', 'package.json'], [], [], claimed)",
  "    print('RESULT', got)",
  'except SystemExit as e:',
  "    print('STOPPED', e.code)",
  ''
].join('\n'));

// The ordinary case: the landing allocated 113.7 and the tree carries the base's 113.6.0.
const out = sh('python3', [driver, base, 'v113.7']);
const version = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version;
assert.notEqual(version, '113.6.0',
  'the tree the commit is built from must not be left at the base version - a tree left there spends the number and can '
  + 'never be released under it');
// the version it carries is the one the landing says it wrote: a write and a message that disagree is the failure this
// guard exists for, and the landing now picks the next free version rather than the claim the world moved past.
const named = /writes v([0-9]+\.[0-9]+\.[0-9]+)/.exec(out) || /put ([0-9]+\.[0-9]+\.[0-9]+) into package\.json/.exec(out);
assert.ok(named, 'the landing says which version it wrote: ' + out.slice(-400));
assert.equal(version, named[1],
  'the tree carries the version the landing says it wrote (' + named[1] + '), not another one');
assert.match(out, /v113\.7/,
  'and a claim the tags have moved past is named rather than swapped in silence: ' + out.slice(0, 400));

// The tree that cannot carry the allocated number must stop the landing, not spend the number.
sh('git', ['checkout', '-q', '--', 'package.json']);
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'probe' }, null, 2) + '\n');
let stopped = '';
try {
  stopped = sh('python3', [driver, base, 'v113.7']);
} catch (e) {
  stopped = String((e.stdout || '') + (e.stderr || ''));
}
assert.match(stopped, /STOPPED 6|no version at all|allocated v113\.7/,
  'a tree with no version line to write must stop the landing before the merge, with the number named');

console.log('ok - the version is written on the tree the commit is built from, and read back');
