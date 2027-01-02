// Round 17710 (w4), from w8: a stale bundle name in a prep's plan, and a prep run by the wrong interpreter.
//
// 1. A wrapper keeps the bundle name it read from a file an earlier round wrote, and a test-only prep never rewrites it, so
//    land.py saw a bundle in the file list, called the round "app code" and refused it at the published-version check.
//    When that name is only the bundle the base's own index.html already carries, it is not this round's file.
// 2. A wrapper that ran every prep with python3 died on a .sh prep with "SyntaxError: set -euo pipefail" - the wrong
//    language, which reads like a broken prep. The extension decides, and a command that disagrees is refused before it runs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');

const code = 'import json, sys, importlib.util\n' +
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])\n' +
  'm = importlib.util.module_from_spec(spec)\n' +
  'spec.loader.exec_module(m)\n' +
  'cmds = ["python3 /downloads/prep-X.sh", "sh /downloads/prep-X.sh", "bash /downloads/prep-X.sh",\n' +
  '        "python3 /downloads/prep-X.py", "env VP_NUM=1 python3 /downloads/prep-X.py 1 --kit k",\n' +
  '        "bash /downloads/prep-X.py", "python3 scripts/land.py --number"]\n' +
  'print(json.dumps({"mismatch": [m.prep_interpreter_mismatch(c) for c in cmds],\n' +
  '                  "bundle": m.base_bundle_name(".", "origin/main")}))\n';
const read = JSON.parse(execFileSync('python3', ['-c', code, path.join(ROOT, 'scripts', 'land.py')],
  { cwd: ROOT, encoding: 'utf8', timeout: 60000 }).trim().split('\n').pop());

// the wrong language is refused by name, and the right one is not
assert.deepEqual(read.mismatch, [['python3', '/downloads/prep-X.sh'], null, null, null, null, ['bash', '/downloads/prep-X.py'], null],
  'a prep file run by the wrong interpreter is named, and the same file run by its own interpreter is not: '
  + JSON.stringify(read.mismatch));

// the base's own bundle, read from the base rather than from a wrapper's file
// Round 17719 (w29): the page is read through tests/page-source.cjs, the one place every source reader goes - the raw
// view, because this line is about the script tag the page sits on disk with, not the script inlined into it.
const onDisk = (require('./page-source.cjs').raw(ROOT).match(/app-1\.[0-9a-f]{10}\.js/g) || []);
assert.equal(new Set(onDisk).size, 1, 'the tree names one bundle, so the check below is about one name: ' + JSON.stringify(onDisk));
assert.equal(read.bundle, onDisk[0],
  'the bundle the base carries is read from its index.html: ' + read.bundle + ' vs ' + onDisk[0]);

// the wiring: the refusal drops a stale name before it refuses, and the prep is checked before it runs
const source = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
assert.equal(source.split('_base_bundle = base_bundle_name(root, args.base)').length - 1, 1,
  'the published-version refusal asks the base for its own bundle once');
assert.equal(source.split('_mism = prep_interpreter_mismatch(args.prep)').length - 1, 1,
  'and the prep is checked for its interpreter once, before it runs');

console.log('PASS a stale bundle name is recognised as the base\'s own, and a prep run by the wrong interpreter is refused by name');
