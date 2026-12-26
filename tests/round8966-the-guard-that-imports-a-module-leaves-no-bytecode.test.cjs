// Round 8966: the round-8964 guard reads land.py by importing it, and an import writes scripts/__pycache__/.
//
// Found a minute after 8964 landed: the tree carried an untracked scripts/__pycache__/land.cpython-310.pyc with the
// minute of the landing on it. An untracked file refuses the next gate for anyone working in that tree, and the file
// was written by the guard rather than by the landing - so a guard that reads a module to check it has to read it
// without leaving bytecode behind. This pins that: run the 8964 guard in a tree with no __pycache__, and the tree still
// has none afterwards.
const assert = require('assert');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const PYCACHE = path.join(ROOT, 'scripts', '__pycache__');
const GUARD_8964 = path.join(ROOT, 'tests', 'round8964-the-message-file-s-first-line-is-its-subject.test.cjs');

// 1. the guard says how it reads the module, so the next person writing one does not have to find this again
const source = fs.readFileSync(GUARD_8964, 'utf8');
assert.ok(/PYTHONDONTWRITEBYTECODE/.test(source),
  'the 8964 guard should read land.py with PYTHONDONTWRITEBYTECODE set, so importing it writes no bytecode');

// 2. and the behaviour: starting from a tree with no __pycache__, running the guard leaves none behind
fs.rmSync(PYCACHE, { recursive: true, force: true });
assert.ok(!fs.existsSync(PYCACHE), 'precondition: no scripts/__pycache__ before the run');

const out = execFileSync(process.execPath, [GUARD_8964], { cwd: ROOT, encoding: 'utf8' });
assert.ok(/round 8964/.test(out), 'the 8964 guard should still pass: ' + out.slice(-200));

const left = fs.existsSync(PYCACHE) ? fs.readdirSync(PYCACHE) : [];
assert.deepStrictEqual(left, [],
  'the 8964 guard left bytecode in the tree (' + left.join(', ') + '); an untracked directory refuses the next gate');

console.log('round 8966: the 8964 guard reads land.py without writing scripts/__pycache__; the tree is unchanged after it runs');
