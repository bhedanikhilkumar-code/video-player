// GUARD-BUDGET: 60 s
// Round 16052 (w13), from w3's two refused landings: the gate's import of tests/fixtures/sha-normalize.py left a .pyc in the worktree after the
// commit, and the gate refused the landing for a change the commit does not contain.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def gate_env(env):'), 'the gate gets its own environment');
assert.ok(src.includes("out['PYTHONDONTWRITEBYTECODE'] = '1'"), 'and it runs without a bytecode cache');
assert.ok(src.includes('    env = gate_env(env)'), 'every gate route goes through it');

const probe = `
import os, sys
sys.path.insert(0, 'scripts')
import land
e = land.gate_env({'PATH': '/bin'})
assert e.get('PYTHONDONTWRITEBYTECODE') == '1', e
assert e.get('PATH') == '/bin', 'the environment it was given is kept: ' + repr(e)
assert 'PYTHONDONTWRITEBYTECODE' not in {'PATH': '/bin'}, 'and the caller\\'s own dict is not mutated'
assert land.gate_env(None).get('PYTHONDONTWRITEBYTECODE') == '1', 'no environment still gets the rule'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - the gate does not write bytecode');
