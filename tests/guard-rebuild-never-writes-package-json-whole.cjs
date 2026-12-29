// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w3's 15251: no WHOLEFILE declaration for package.json survives, whatever its shape.
//
// The landing writes package.json's version inside the lock, after the prep, so a whole-file copy of that file is always the one
// from before the write and puts the old version back. w3's rebuilt module carried BASEFILE_6 and WHOLEFILE_6 for the same file,
// and the gate refused the second one. The swap that was meant to replace that declaration only matched one shape, so any other
// shape went through.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-pkgwhole2-'));
const mod = path.join(dir, 'mod.py');
const sha = 'a'.repeat(64), other = 'b'.repeat(64);
fs.writeFileSync(mod, [
  'BASEFILE_6 = "package.json ' + sha + '"',
  'WHOLEFILE_6 = "package.json ' + sha + ' absent"',
  'WHOLEFILE_7 = "package.json ' + sha + ' ' + other + '"',
  'BASEFILE_8 = "README.md ' + other + '"',
  ''
].join('\n'));

const probe = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location('land_under_test', 'scripts/land.py')
mod = importlib.util.module_from_spec(spec)
sys.modules['land_under_test'] = mod
try:
    spec.loader.exec_module(mod)
except SystemExit:
    pass
except Exception as e:
    print(json.dumps({'error': '%s: %s' % (type(e).__name__, e)}))
    raise SystemExit(0)
fn = getattr(mod, 'version_declared_by_base_only', None)
if fn is None:
    print(json.dumps({'exists': False}))
    raise SystemExit(0)
fn(sys.argv[1])
print(json.dumps({'exists': True, 'text': open(sys.argv[1]).read()}))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe, mod], { cwd: root, encoding: 'utf8', timeout: 45000 });
} catch (e) {
  assert.fail('the package.json declaration swap could not be read out of scripts/land.py: ' + String(e.stderr || e.message).slice(-1200));
}
const res = JSON.parse(String(out).trim().split('\n').pop());
assert.equal(res.exists, true, 'scripts/land.py has no swap for package.json\'s declaration: ' + JSON.stringify(res).slice(0, 400));

const lines = res.text.split('\n');
const whole = lines.filter((l) => l.startsWith('WHOLEFILE_') && l.includes('"package.json'));
const base = lines.filter((l) => l.startsWith('BASEFILE_') && l.includes('"package.json'));
assert.deepEqual(whole, [],
  'no WHOLEFILE declaration may name package.json, whatever its shape - a copy of the version file cannot be right, because the '
  + 'landing writes the version after every prep: ' + whole.join(' | ').slice(0, 400));
assert.ok(base.length > 0,
  'and the base hash must still be declared, or the gate has no pair for package.json: ' + res.text.slice(0, 400));

console.log('ok - package.json is declared by its base hash only, and no whole-file declaration for it survives any shape');
