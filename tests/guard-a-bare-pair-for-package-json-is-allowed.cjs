// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w15's 15304: a bare package.json pair is the sanctioned shape; only a COPY is refused.
//
// 15306 refuses a module that declares package.json as a whole file, because the whole-file copy drops the version line - but the
// pair with no body is what mkpatch writes for --declarations-only package.json and what land.py writes to authorise the version
// line it just wrote. w15's 15304 printed the authorising line, then the pair, then aborted on the pair.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const probe = `
import importlib.util, json, os, sys, tempfile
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
fn = getattr(mod, 'package_json_wholefile_in_module', None)
if fn is None:
    print(json.dumps({'exists': False}))
    raise SystemExit(0)
d = tempfile.mkdtemp()
sha, other = 'a' * 64, 'b' * 64
bare = os.path.join(d, 'bare.py')
copy = os.path.join(d, 'copy.py')
open(bare, 'w').write('WHOLEFILE_0 = "package.json %s %s"\\nDECLARATIONS_ONLY_0 = "package.json"\\n' % (sha, other))
open(copy, 'w').write('WHOLEFILE_0 = "package.json %s %s"\\nF0 = base64.b64decode(r\\'\\'\\'eyJ2IjogMX0=\\'\\'\\').decode("utf-8")\\n'
                      'io.open(\\'package.json\\', \\'w\\', encoding=\\'utf-8\\', newline=\\'\\\\n\\').write(F0)\\n' % (sha, other))
print(json.dumps({'exists': True, 'bare': len(fn([bare])), 'copy': len(fn([copy]))}))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 45000 });
} catch (e) {
  assert.fail('the package.json declaration check could not be read out of scripts/land.py: ' + String(e.stderr || e.message).slice(-1200));
}
const res = JSON.parse(String(out).trim().split('\n').pop());
assert.equal(res.exists, true, 'scripts/land.py has no check for a package.json whole-file declaration: ' + JSON.stringify(res).slice(0, 400));
assert.equal(res.copy, 1,
  'a module that carries a COPY of package.json must be refused: the copy drops the version line the landing wrote');
assert.equal(res.bare, 0,
  'a pair with no body must NOT be refused: it is what mkpatch writes for --declarations-only package.json and what the landing '
  + 'writes to authorise the version line it just wrote, so refusing it makes the landing abort on its own declaration');

console.log('ok - a bare package.json pair is allowed and a whole-file copy of it is still refused');
