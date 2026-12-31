// GUARD-BUDGET: 25 s - one python driver, a three-commit scratch repo, and it finishes in about 2 s.
//
// Round 12861 (w4): the stack path declares rounds/NUMBERS.md itself, the way the single path does.
//
// w19's 00:02 stack was refused with "the patch does not declare the base hash of rounds/NUMBERS.md". The single landing
// calls declare_ledger_in_module before its gate; the stack path added the ledger to the last round's file list and never
// declared it, so a stack could only land when the last round's prep happened to declare a file land.py itself writes.
//
// This drives the function main() calls - not a shape invented for the test - and it checks both answers: a module
// without the declaration gets it, and a module that already carries it is left alone. It also holds the structure that
// made 12829 expensive: the helper is at module level, and main() calls it, so a helper nested inside main() fails here.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import ast, io, json, os, subprocess, tempfile

LAND = ${JSON.stringify(LAND)}
out = {}

# structure first: a module-level helper, called from inside main(), is what a lane can rely on
src = io.open(LAND, encoding='utf-8').read()
tree = ast.parse(src)
top = [n.name for n in tree.body if isinstance(n, ast.FunctionDef)]
out['helper_at_module_level'] = 'declare_ledger_for_stack' in top
mains = [n for n in tree.body if isinstance(n, ast.FunctionDef) and n.name == 'main']
out['one_main'] = len(mains) == 1
calls = []
if mains:
    calls = [n for n in ast.walk(mains[0]) if isinstance(n, ast.Call) and getattr(n.func, 'id', '') == 'declare_ledger_for_stack']
out['calls_in_main'] = len(calls)

import importlib.util
spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out['has_function'] = hasattr(land, 'declare_ledger_for_stack')

def scratch():
    d = tempfile.mkdtemp()
    os.makedirs(os.path.join(d, 'rounds'))
    os.makedirs(os.path.join(d, 'scripts'))
    with io.open(os.path.join(d, 'rounds', 'NUMBERS.md'), 'w') as fh:
        fh.write('| 1 | w4 | 2026-12-19 | a row |\\n')
    subprocess.run(['git', 'init', '-q'], cwd=d, check=True)
    subprocess.run(['git', 'add', '-A'], cwd=d, check=True)
    subprocess.run(['git', '-c', 'user.name=x', '-c', 'user.email=x@y', 'commit', '-qm', 'base'], cwd=d, check=True)
    return d

def base_sha(d):
    return subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=d, capture_output=True, text=True, check=True).stdout.strip()

if out['has_function']:
    # 1. a module with no declaration gets one, and it names the file and both hashes
    d = scratch()
    module = os.path.join(d, 'scripts', 'patch-9.py')
    io.open(module, 'w').write('F0 = "x"\\n')
    before = io.open(module, encoding='utf-8').read()
    # land.py resolves the module path against the process cwd, the way it runs from the repo root - so the driver
    # stands in the scratch repo, exactly as main() does
    here = os.getcwd()
    os.chdir(d)
    got = land.declare_ledger_for_stack([{'patch': ['scripts/patch-9.py']}], base_sha(d), d)
    after = io.open(module, encoding='utf-8').read()
    out['declared'] = got
    out['added_basfile'] = 'BASEFILE_' in after and 'rounds/NUMBERS.md ' in after
    out['added_wholefile'] = 'WHOLEFILE_' in after and 'rounds/NUMBERS.md ' in after
    out['kept_content'] = after.startswith(before)
    # 2. the accepting case: a module that already declares it is left byte-identical
    got2 = land.declare_ledger_for_stack([{'patch': ['scripts/patch-9.py']}], base_sha(d), d)
    os.chdir(here)
    out['second_call'] = got2
    out['unchanged'] = io.open(module, encoding='utf-8').read() == after
    # 3. the stack shape: only the LAST round's module is declared, and a round with no patch is not an error
    d2 = scratch()
    m1 = os.path.join(d2, 'scripts', 'patch-1.py'); io.open(m1, 'w').write('A = 1\\n')
    m2 = os.path.join(d2, 'scripts', 'patch-2.py'); io.open(m2, 'w').write('B = 2\\n')
    here2 = os.getcwd()
    os.chdir(d2)
    got3 = land.declare_ledger_for_stack([{'patch': ['scripts/patch-1.py']}, {'patch': ['scripts/patch-2.py']}], base_sha(d2), d2)
    out['stack_declared'] = got3
    out['first_untouched'] = 'NUMBERS' not in io.open(m1, encoding='utf-8').read()
    out['last_declared'] = 'NUMBERS' in io.open(m2, encoding='utf-8').read()
    # 4. a prep that declared the ledger itself, as a WHOLEFILE only, is recognised as already-declared: a second
    #    declaration is the quiet kind of mistake, so the case w19 will actually have is held here
    m3 = os.path.join(d2, 'scripts', 'patch-3.py')
    io.open(m3, 'w').write('WHOLEFILE_0 = "rounds/NUMBERS.md aaaa bbbb"\\n')
    before3 = io.open(m3, encoding='utf-8').read()
    os.chdir(d2)
    got4 = land.declare_ledger_for_stack([{'patch': ['scripts/patch-3.py']}], base_sha(d2), d2)
    out['own_wholefile_call'] = got4
    out['own_wholefile_unchanged'] = io.open(m3, encoding='utf-8').read() == before3
    # 5. a stack whose last round names no patch does not crash - it simply declares nothing
    out['no_patch'] = land.declare_ledger_for_stack([{'files': ['tests/x.test.cjs']}], base_sha(d2), d2)
    os.chdir(here2)

print('RESULT ' + json.dumps(out))
`;
const run = spawnSync('python3', ['-c', DRIVER], {
  cwd: ROOT, encoding: 'utf8', timeout: 60000,
  env: Object.assign({}, process.env, { PYTHONDONTWRITEBYTECODE: '1' }),
});
const said = String(run.stdout || '') + String(run.stderr || '');
const line = said.split('\n').filter((l) => l.startsWith('RESULT ')).pop();
assert.ok(line, 'the driver should answer: ' + said.slice(-700));
const r = JSON.parse(line.slice('RESULT '.length));

assert.equal(r.helper_at_module_level, true, 'the helper is a module-level function, so main() cannot end before it');
assert.equal(r.one_main, true, 'land.py has exactly one module-level main()');
assert.equal(r.calls_in_main, 1, 'main() calls the helper exactly once, in the stack branch');
assert.equal(r.has_function, true, 'declare_ledger_for_stack exists');

assert.equal(r.declared, true, 'a stack whose last module carries no ledger declaration gets one');
assert.equal(r.added_basfile, true, 'the declaration names the ledger as a BASEFILE');
assert.equal(r.added_wholefile, true, 'and as a WHOLEFILE, so the row the landing writes is authorised');
assert.equal(r.kept_content, true, 'the module keeps what it already had');
assert.equal(r.second_call, false, 'a module that already declares the ledger is not declared twice');
assert.equal(r.unchanged, true, 'and the second call leaves it byte-identical');
assert.equal(r.stack_declared, true, 'on a two-round stack the ledger is declared');
assert.equal(r.first_untouched, true, 'in the LAST round module, not the first');
assert.equal(r.last_declared, true, 'which is the commit that completes the stack');
assert.equal(r.own_wholefile_call, false, 'a module that already declares the ledger as a WHOLEFILE is left alone');
assert.equal(r.own_wholefile_unchanged, true, 'and gets no second declaration');
assert.equal(r.no_patch, false, 'a stack whose last round names no patch declares nothing rather than crashing');

console.log('round 12861: the stack path declares the ledger itself, and leaves a module that already does alone');
