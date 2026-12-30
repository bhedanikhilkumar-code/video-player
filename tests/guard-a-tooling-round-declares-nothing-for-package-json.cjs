// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w12's three shapes: a round that does not name package.json gets no declaration for it.
//
// 15315 made the rebuild ask mkpatch for --declarations-only package.json ALWAYS, so a tests-only tooling round's module carried a
// base-hash pair for a file the round never touched - and then the manifest reconcile refused it ("does not carry 1 file(s) ...
// package.json"), with no shape left: naming it in --files trips the base-hash refusal, declaring it in the module trips the
// tooling refusal, leaving it out trips the manifest.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const mod = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'r-toolingpkg-')), 'mod.py');
const probe = `
import importlib.util, json, os, subprocess, sys
spec = importlib.util.spec_from_file_location('land_under_test', 'scripts/land.py')
m = importlib.util.module_from_spec(spec)
sys.modules['land_under_test'] = m
try:
    spec.loader.exec_module(m)
except SystemExit:
    pass
except Exception as e:
    print(json.dumps({'error': '%s: %s' % (type(e).__name__, e)}))
    raise SystemExit(0)
fn = getattr(m, 'refresh_patch_module', None)
if fn is None:
    print(json.dumps({'exists': False}))
    raise SystemExit(0)
base = subprocess.run(['git', 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
open(sys.argv[1], 'w').write('# empty\\n')
# a round that names docs only - no app file, no package.json
fn('.', base, ['docs/lane-notes.md'], [], sys.argv[1])
text = open(sys.argv[1]).read()
decl = [l for l in text.splitlines() if 'package.json' in l and (l.startswith('BASEFILE_') or l.startswith('WHOLEFILE_') or l.startswith('DECLARATIONS_ONLY_'))]
print(json.dumps({'exists': True, 'decl': decl}))
`;
let out;
try {
  out = execFileSync('python3', ['-c', probe, mod], { cwd: root, encoding: 'utf8', timeout: 50000 });
} catch (e) {
  assert.fail('the rebuild could not be read out of scripts/land.py: ' + String(e.stderr || e.message).slice(-1200));
}
const res = JSON.parse(String(out).trim().split('\n').pop());
assert.equal(res.exists, true, 'scripts/land.py has no rebuild to read: ' + JSON.stringify(res).slice(0, 400));
assert.deepEqual(res.decl, [],
  'a round that does not name package.json must get no declaration for it: the file is not the round\'s, and a pair for it is '
  + 'what the manifest reconcile then refuses. Found: ' + JSON.stringify(res.decl).slice(0, 400));

console.log('ok - a round that does not name package.json gets no declaration for it from the rebuild');
