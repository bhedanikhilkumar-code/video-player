// Round 17697 (w4): a bundle landing takes the landing lock before its gate.
//
// Measured by w6 on 17608: a bundle round gated outside the lock, another bundle round merged inside that window, and its
// merge PUT answered 405 twice because the PR was dirty - each abort spends the call and the API budget. Every bundle round
// rewrites index.html and scripts/bundles.manifest, so two of them cannot share a gate window. The decision is one function
// (lock_before_gate) and the landing path calls it, so the two halves of this guard are the truth table and the wiring:
// a table that says the right thing and a landing that does not ask it would be the same defect with a nicer name.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');

const code = 'import json, sys, importlib.util\n' +
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])\n' +
  'm = importlib.util.module_from_spec(spec)\n' +
  'spec.loader.exec_module(m)\n' +
  'bundles = ["index.html", "scripts/bundles.manifest", "./index.html", "app-1.abcdef0123.js", "docs/a.md", "docs/index.html.bak"]\n' +
  'out = {"bundle": [m.bundle_landing([f]) for f in bundles],\n' +
  '       "gate": [[m.lock_before_gate([f], fm) for f in bundles] for fm in (True, False)]}\n' +
  'print(json.dumps(out))\n';
const read = JSON.parse(execFileSync('python3', ['-c', code, path.join(ROOT, 'scripts', 'land.py')],
  { cwd: ROOT, encoding: 'utf8', timeout: 60000 }).trim().split('\n').pop());

// which files make a landing a bundle landing
assert.deepEqual(read.bundle, [true, true, true, false, false, false],
  'index.html and scripts/bundles.manifest make it a bundle landing, and nothing else does (a bundle file name, a doc, or a '
  + 'backup of index.html does not): ' + JSON.stringify(read.bundle));

// under the fast merge the split is kept for every other landing, and dropped for a bundle one
assert.deepEqual(read.gate[0], [true, true, true, false, false, false],
  'with the fast merge on, a bundle landing takes the lock before its gate and the rest keep the split: '
  + JSON.stringify(read.gate[0]));
assert.deepEqual(read.gate[1], [true, true, true, true, true, true],
  'and without the fast merge every landing takes it before the gate, which is the path that was already there: '
  + JSON.stringify(read.gate[1]));

// the wiring: the landing path asks that function, once, instead of reading FAST_MERGE itself
const source = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
const wired = source.split('\n').filter((l) => /if not lock_before_gate\(args\.files, FAST_MERGE\):/.test(l));
assert.equal(wired.length, 1, 'the landing path asks lock_before_gate once: ' + JSON.stringify(wired));
assert.equal(source.split('the landing is split in two halves').length - 1, 1,
  'and the split path is still there for the landings that keep it');

console.log('PASS a bundle landing takes the landing lock before its gate, and every other landing keeps the split');
