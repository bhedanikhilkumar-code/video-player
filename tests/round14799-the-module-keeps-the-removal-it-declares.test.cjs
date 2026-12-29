// GUARD-BUDGET: 30 s
// Round 14799 (w13), from main and w24's 14606: the module the gate reads keeps the removal it declares.
//
// A round that retires a bundle declares the removal in a WHOLEFILE "absent" line, which mkpatch builds from the base. The
// module is rebuilt inside the gate from the tree and the landing's file list - and the prepared-tree call never passed the
// delete list, so the rebuilt module dropped that line and the gate refused the round for a removal it had declared itself:
// "unauthored removal in app-1.<new>.js", with a different bundle name on every attempt.
//
// This guard drives the real gate_tree on a repo of its own: a base with a bundle, a round that changes the page and retires
// that bundle, and a module that declares the removal. After the gate has run, the module the gate read must still declare it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r14799-'));
const sh = (cmd, args) => execFileSync(cmd, args, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

sh('git', ['init', '-q', '.']);
sh('git', ['config', 'user.email', 'guard@example.invalid']);
sh('git', ['config', 'user.name', 'guard']);
fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'probe', version: '1.2.0' }, null, 2) + '\n');
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<script src="/app-old.js"></script>\n');
fs.writeFileSync(path.join(dir, 'app-old.js'), 'window.OLD = 1;\n');
fs.mkdirSync(path.join(dir, 'scripts'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'scripts', 'mkpatch.py'), path.join(dir, 'scripts', 'mkpatch.py'));
sh('git', ['add', '-A']);
sh('git', ['commit', '-qm', 'Round 90020 (w1): the base the round retires a bundle from']);
const base = sh('git', ['rev-parse', 'HEAD']).trim();
// The round: the page names a new bundle and the old one is retired.
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>\n<script src="/app-new.js"></script>\n');
fs.writeFileSync(path.join(dir, 'app-new.js'), 'window.NEW = 1;\n');
fs.rmSync(path.join(dir, 'app-old.js'));
const mod = path.join(dir, 'mod.py');
sh('python3', [path.join(dir, 'scripts', 'mkpatch.py'), mod, base, 'index.html', 'app-new.js', 'app-old.js']);
const declared = fs.readFileSync(mod, 'utf8');
assert.match(declared, /app-old\.js .*absent/, 'the prep\'s module declares the retirement before the gate ever runs');

const gate = path.join(dir, 'gate.sh');
fs.writeFileSync(gate, '#!/bin/sh\necho "prepush-check: OK - stub gate"\nexit 0\n');
fs.chmodSync(gate, 0o755);
const driver = path.join(dir, 'drive.py');
fs.writeFileSync(driver, [
  'import os, sys',
  'sys.path.insert(0, ' + JSON.stringify(path.join(ROOT, 'scripts')) + ')',
  'import land',
  'land._DECLARES_VERSION = True',
  "land._FILES = ['index.html', 'app-new.js', 'package.json']",
  'env = {' + "'VP_GATE_CMD': " + JSON.stringify(gate) + ", 'VP_LAND_API_STUB': '1', 'PATH': os.environ['PATH']}",
  'land.gate_tree(' + JSON.stringify(dir) + ", sys.argv[1], [], [" + JSON.stringify(mod) + "], env, 'the probe tree',",
  "               ref=sys.argv[1], module_files=['index.html', 'app-new.js'])",
  "print('DRIVER-DONE')",
  ''
].join('\n'));
const out = sh('python3', [driver, base]);
assert.match(out, /DRIVER-DONE/, 'the gate should have run and returned on the probe tree');

const after = fs.readFileSync(mod, 'utf8');
assert.match(after, /app-old\.js .*absent/,
  'the module the gate reads must still declare the removal this round makes - without that line the gate refuses the round '
  + 'for an "unauthored removal" of the very bundle the round retires');

console.log('ok - the module the gate reads keeps the removal it declares');
