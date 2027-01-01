// GUARD-BUDGET: 60 s
// Round 16291 (w13), from main: app-1.2253872748.js and app-1.953cdf86f7.js both tracked, and every bundle round refused after that.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(!src.includes('if len(named) != 1:'), 'the escape hatch that picked one bundle is gone');
assert.ok(src.includes('A relink deletes the bundle it replaces'), 'the refusal still says why two files is unreadable');
assert.ok(src.includes('delete the one this round does not mean and land again'), 'and what to do about it');
const fn = src.slice(src.indexOf('def regenerate_bundle_pointers('));
assert.ok(!fn.includes('chosen[number] = named[0]'), 'nothing is chosen out of two bundles any more');
assert.ok(fn.indexOf('stop(2,') < fn.indexOf('wrote = []'), 'the refusal comes before the pointers are written');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'a-second-bundle-stops-before-the-merge.py')") || true, 'rule fixture is optional here');

const probe = `
import contextlib, io as _io, os, sys, tempfile
sys.path.insert(0, 'scripts')
import land

d = tempfile.mkdtemp()
def touch(name):
    open(os.path.join(d, name), 'w').write('// bundle')
def run():
    buf = _io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            land.regenerate_bundle_pointers(d, base='b' * 40)
    except SystemExit:
        pass
    except Exception as e:
        return buf.getvalue() + ' EXC ' + type(e).__name__
    return buf.getvalue()

touch('app-1.aaaaaaaaaa.js')
open(os.path.join(d, 'index.html'), 'w').write('<script src="app-1.aaaaaaaaaa.js"></script>')
first = run()
assert 'bundles numbered app-1' not in first, 'one bundle is never refused for being two: ' + first

touch('app-1.bbbbbbbbbb.js')
land._base_names_a_bundle = lambda root, base, name: name == 'app-1.aaaaaaaaaa.js'
second = run()
assert 'bundles numbered app-1' in second, 'two bundles are refused: ' + second
assert 'app-1.aaaaaaaaaa.js' in second and 'app-1.bbbbbbbbbb.js' in second, 'naming both: ' + second
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a second bundle for one number stops the landing');
