// Round 11503 (worker 4), from main. The ledger-only rule was the wrong shape: a tests-only pin or a docs round landing while
// a lane preps moves the base without touching anything that lane writes, and the rule still refused. The rule is now general -
// a move is safe when none of the moved paths are the round's own - and a re-apply re-runs the round's test on the new tree,
// because a reset plus a re-apply that skips the test is landing an untested tree.
//
// Four cases are driven here with a stand-in git, and the sequence is read out of the source: reset, then re-apply, then re-test,
// in that order. A guard that would still pass if someone deleted the re-test is not a guard.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'move2-' + process.pid + '.py');
fs.writeFileSync(file, `
import json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

def fake(paths):
    class R:
        stdout = '\\n'.join(paths) + ('\\n' if paths else '')
        returncode = 0
    return lambda *a: R()

OURS = ['scripts/land.py', 'tests/round1-x.test.cjs', 'rounds/NUMBERS.md']
out = {
  # a move in files this round does not touch: safe, the round re-applies
  'disjoint': m.move_touches_ours('.', 'a'*40, 'b'*40, OURS, git=fake(['tests/round6461-pin.test.cjs', 'rounds/NUMBERS.md'])),
  # a move in the ledger only: safe, because the union rebuilds it from the tip
  'ledger_only': m.move_touches_ours('.', 'a'*40, 'b'*40, OURS, git=fake(['rounds/NUMBERS.md'])),
  # a move in one of our own files: a real conflict
  'ours': m.move_touches_ours('.', 'a'*40, 'b'*40, OURS, git=fake(['scripts/land.py'])),
  # nothing moved at all
  'nothing': m.move_touches_ours('.', 'a'*40, 'b'*40, OURS, git=fake([])),
}
print(json.dumps(out))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
assert.equal(out.disjoint, false, 'a move in files we do not touch is not a conflict, so the round re-applies');
assert.equal(out.ledger_only, false, 'the ledger alone is never a conflict');
assert.equal(out.ours, true, 'a move in a file we also touch is a conflict, and still refuses');
assert.equal(out.nothing, false, 'and nothing moved is not a conflict either');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const reset = src.indexOf("subprocess.run(['git', 'reset', '--hard', '-q', _stale[0]]");
const prep = src.indexOf("_again = subprocess.run(['sh', '-c', args.prep]");
const retest = src.indexOf("for _t in (args.test or []):");
assert.ok(reset > 0 && prep > 0 && retest > 0, 'the re-apply path has a reset, a prep and a re-test');
assert.ok(reset < prep && prep < retest, 'and they run in that order: reset ' + reset + ', prep ' + prep + ', re-test ' + retest);
assert.ok(/passed again on the tree this landing will commit/.test(src), 'and a passing re-test says so, so the log shows the tree was tested');
assert.ok(/not move_touches_ours\(root, args\.base, _stale\[0\], _ours\)/.test(src), 'the rule is the general one, not a whitelist of the ledger');
console.log('PASS a move in files we do not touch re-applies and re-tests; a move in ours refuses');
