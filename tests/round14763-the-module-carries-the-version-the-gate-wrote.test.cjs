// GUARD-BUDGET: 30 s
// Round 14763 (w13), from main and w12's trim round: the version is written INSIDE the gate.
//
// check_version_step writes package.json when the tree still carries its base's version ("if have != want_file and not fix:
// fix = True"), and that write happens in gate_tree, after the module was built from the prepared tree. So the module
// declares the tree before the version, and prepush-check reads package.json as "a change this patch did not make"
// (scripts/prepush-check.sh refuses a changed file the patch never names) - the landing aborts inside its own gate.
//
// This guard drives the real gate_tree, with the gate itself stubbed (a fake landing may name its own gate), and asks the one
// question a person would ask: the module the gate reads, does it declare the package.json the gate just wrote?
//
// Round 16624 (w4): the module declares every file it writes by its BASE hash - mkpatch writes BASEFILE_n = "<path> <sha of
// the file in the base tree>", and land re-declares package.json for the re-applied tree after it writes the version. This
// guard used to demand the hash of the file AFTER the gate's write, which no module has ever carried, so it failed on every
// tree. It now asserts the declaration that keeps the landing alive (a BASEFILE row naming package.json, carrying the base
// hash) and, so the check has teeth, that a module built without package.json in its file list carries no such row.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r14763-'));
const sh = (cmd, args) => execFileSync(cmd, args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

sh('git', ['init', '-q', '.']);
sh('git', ['config', 'user.email', 'guard@example.invalid']);
sh('git', ['config', 'user.name', 'guard']);
// The probe repo is a landing in miniature: a player file the round changes, and a package.json carrying the BASE version,
// which is the shape check_version_step writes over.
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'probe', version: '1.2.0', files: ['app.js'] }, null, 2) + '\n');
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<script>window.x=1;</script>\n');
fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'scripts', 'mkpatch.py'), path.join(dir, 'scripts', 'mkpatch.py'));
sh('git', ['add', '-A']);
sh('git', ['commit', '-qm', 'base']);
const base = sh('git', ['rev-parse', 'HEAD']).trim();
const crypto = require('node:crypto');
const basePkgHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, 'package.json'))).digest('hex');
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<script>window.x=1;</script>\n<script>window.y=2;</script>\n');
const mod = path.join(dir, 'mod.py');
sh('python3', [path.join(dir, 'scripts', 'mkpatch.py'), mod, base, 'index.html']);
const gate = path.join(dir, 'gate.sh');
fs.writeFileSync(gate, '#!/bin/sh\necho "prepush-check: OK - stub gate"\nexit 0\n');
fs.chmodSync(gate, 0o755);
const driver = path.join(dir, 'drive.py');
fs.writeFileSync(driver, [
  'import os, sys',
  'sys.path.insert(0, ' + JSON.stringify(path.join(ROOT, 'scripts')) + ')',
  'import land',
  "land._DECLARES_VERSION = True",
  "land._FILES = ['index.html', 'package.json']",
  'land._TOOLING = False',
  'land._FIX_VERSION = True',
  "env = {'VP_GATE_CMD': " + JSON.stringify(gate) + ", 'VP_LAND_API_STUB': '1', 'PATH': os.environ['PATH']}",
  'land.gate_tree(' + JSON.stringify(dir) + ", sys.argv[1], [], [" + JSON.stringify(mod) + "], env, 'the probe tree',",
  "               ref=sys.argv[1], module_files=['index.html', 'package.json'])",
  "print('DRIVER-DONE')",
  ''
].join('\n'));
const out = sh('python3', [driver, base]);
assert.match(out, /DRIVER-DONE/, 'the gate should have run and returned on the probe tree');

const version = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version;
assert.equal(version, '1.3.0', 'the gate writes one step above the base version, so the probe is only meaningful if it wrote 1.3.0');

const moduleText = fs.readFileSync(mod, 'utf8');
assert.ok(moduleText.includes('package.json'),
  'the module the gate reads must declare the package.json the gate just wrote - without it prepush-check refuses the '
  + 'version as "a change this patch did not make" and the landing aborts inside its own gate');
// mkpatch declares a file by the hash it had in the base tree: the row for package.json must carry the hash of the file the
// gate read, before it wrote the version over it.
const row = moduleText.split('\n').find((l) => /^BASEFILE_\d+ = "package\.json /.test(l)) || '';
assert.ok(row.includes(basePkgHash),
  'the package.json row must carry the hash the gate read (' + basePkgHash.slice(0, 8) + '), not one the file never had - '
  + 'row was "' + row.slice(0, 90) + '"');
// the teeth: a module built from index.html alone declares no package.json row, so a landing whose module was built before
// the gate wrote the version is refused by exactly the check above rather than passing it.
const lean = path.join(dir, 'lean.py');
sh('python3', [path.join(dir, 'scripts', 'mkpatch.py'), lean, base, 'index.html']);
const leanRow = fs.readFileSync(lean, 'utf8').split('\n').some((l) => /^BASEFILE_\d+ = "package\.json /.test(l));
assert.equal(leanRow, false,
  'a module built without package.json in its file list must not carry a package.json row - if it does, the check above '
  + 'passes on the very shape this guard exists to refuse');

console.log('ok - the module the gate reads declares the package.json the gate wrote, by the hash the gate read');
