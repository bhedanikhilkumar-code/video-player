// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main and w10/w11/w24: package.json is never a whole-file patch.
//
// The landing writes package.json's version itself, inside the lock, after the prep. A module that carries the whole file was
// built before that write, so on the re-apply pass its copy puts the old version back and the gate refuses with "the copy it
// carries drops a line no patch script accounts for" - a sentence about dropped lines for a fault that is about who writes
// the version. Three lanes read that sentence as a gate problem tonight, and each of them then lost the round a second way.
//
// This guards the refusal itself, on the shape and not on a staged landing: a module that declares package.json as a
// WHOLEFILE pair must be found by the check and must be refused with a sentence that names the BASEFILE cure. On a tree
// without the check the function does not exist, which is RED.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r-pkgwhole-'));
const mod = path.join(dir, 'mod.py');
const other = path.join(dir, 'other.py');
fs.writeFileSync(mod, 'WHOLEFILE_0 = "package.json ' + 'a'.repeat(64) + ' ' + 'b'.repeat(64) + '"\n');
fs.writeFileSync(other, 'BASEFILE_0 = "index.html ' + 'c'.repeat(64) + '"\nWHOLEFILE_1 = "index.html ' + 'd'.repeat(64) + ' ' + 'e'.repeat(64) + '"\n');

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
find = getattr(mod, 'package_json_wholefile_in_module', None)
if find is None:
    print(json.dumps({'exists': False}))
    raise SystemExit(0)
found = find([sys.argv[1], sys.argv[2]])
sentence = ''
if found:
    sentence = getattr(mod, 'package_json_wholefile_sentence')(found[0], [sys.argv[1], sys.argv[2]])
print(json.dumps({'exists': True, 'found': found, 'sentence': sentence}))
`;

let out;
try {
  out = execFileSync('python3', ['-c', probe, mod, other], { cwd: root, encoding: 'utf8', timeout: 45000 });
} catch (e) {
  assert.fail('the check could not be read out of scripts/land.py: ' + String(e.stderr || e.message).slice(-1200));
}
const res = JSON.parse(String(out).trim().split('\n').pop());

assert.equal(res.exists, true,
  'scripts/land.py has no check for a module that carries package.json as a whole file, so the lane is still told about '
  + 'dropped lines instead of about the declaration that is wrong: ' + JSON.stringify(res).slice(0, 600));
assert.equal(res.found.length, 1,
  'exactly the module that declares package.json as a whole file must be found, and the one that declares index.html that way '
  + 'must not: ' + JSON.stringify(res).slice(0, 600));
assert.match(res.sentence, /declares package\.json as a whole file/,
  'the refusal must name the declaration that is wrong: ' + res.sentence);
assert.match(res.sentence, /BASEFILE/,
  'and it must name the cure - a BASEFILE pair, no copy - because the landing writes the version itself: ' + res.sentence);

console.log('ok - a module that carries package.json as a whole file is found and refused with the BASEFILE cure named');
