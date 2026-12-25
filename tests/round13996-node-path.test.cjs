#!/usr/bin/env node
// GUARD-BUDGET: 20
// Round 13996 (w4), tooling: the child env carries every module directory, and a failed load keeps its whole output.
//
// w16's landing refused twice with "the tree does not load cleanly ... Node.js v22.24.0" - the bottom of a crash dump, while the reason
// (smoke-load.cjs could not resolve playwright, which this box keeps at /tmp/vp-test-tools/node_modules) was above it. The landing
// exported ONE directory as NODE_PATH, so the child that needed another could not resolve it. This drives keep_child_output for real
// and asks the source whether both load refusals name the file they kept, and whether one NODE_PATH is built from every directory.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const LAND = path.join(ROOT, 'scripts', 'land.py');

const DRIVER = String.raw`
import importlib.util, json, os, sys

spec = importlib.util.spec_from_file_location('land', sys.argv[1])
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

out = {'has_helper': hasattr(land, 'keep_child_output')}
text = 'SMOKE-FAIL the tree does not load cleanly\n' + 'at Object.<anonymous> (/x/y.cjs:1:1)\n' * 5 + 'Node.js v22.24.0\n'
if out['has_helper']:
    p = land.keep_child_output(text, 'load')
    out['path'] = p
    out['exists'] = bool(p) and os.path.exists(p)
    out['whole'] = open(p, encoding='utf-8').read() if out['exists'] else ''
    out['empty'] = land.keep_child_output('', 'load')
print(json.dumps(out))
`;

const run = spawnSync('python3', ['-B', '-c', DRIVER, LAND], { cwd: ROOT, encoding: 'utf8', timeout: 60000 });
if (run.status !== 0) {
  console.log('FAIL the helper could not be driven :: ' + ((run.stderr || '') + (run.stdout || '')).split('\n').filter(Boolean).slice(-3).join(' | '));
  process.exit(1);
}
const r = JSON.parse(run.stdout.trim().split('\n').pop());
const src = fs.readFileSync(LAND, 'utf8');
let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

check('a child\'s whole output can be kept in a file a lane can read', () => {
  assert.equal(r.has_helper, true, 'the landing has no keep_child_output, so a refusal still carries only a tail');
  assert.ok(r.exists, 'it returned no file: ' + JSON.stringify(r.path));
  assert.match(String(r.whole), /SMOKE-FAIL/, 'the file does not carry the first line');
  assert.match(String(r.whole), /Node\.js v22\.24\.0/, 'the file does not carry the last line');
});

check('both load refusals name the file they kept', () => {
  const n = (src.match(/keep_child_output\(smoke\.stdout \+ smoke\.stderr/g) || []).length;
  assert.equal(n, 2, 'only ' + n + ' of the two load refusals keeps the output');
  assert.match(src, /whole output is in %s/, 'the refusal does not name the file');
});

check('one NODE_PATH is built from every directory the landing resolved', () => {
  assert.match(src, /NODE_PATH_CARRIES_EVERY_DIR/, 'the single NODE_PATH is not there');
  assert.ok(!/env\['NODE_PATH'\] = acorn\b/.test(src), 'a single directory is still exported for acorn');
  assert.ok(!/env\['NODE_PATH'\] = ':'.join\(dict\.fromkeys\(\[pw\]/.test(src), 'a single directory is still exported for playwright');
  assert.match(src, /\/tmp\/vp-test-tools\/node_modules/, 'the test-tools directory the box keeps is not in the list');
});

if (failed) { console.log('FAILED ' + failed + ' check(s)'); process.exit(1); }
