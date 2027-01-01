// Round 11501 (worker 4), from main and w16. Every round edits rounds/NUMBERS.md to record its row, so two concurrent
// landings always touch that file and the base moves under whichever loses. A move that touched nothing else is not a
// conflict: the round is re-applied on the new tip and its row rebuilt on top of the rows that landed in between. A move that
// touched anything else is a real conflict and still refuses. Both cases are driven here with a stand-in git, and the call
// site is read from the source because "only with a prep, and after a reset" is part of the contract.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'move-' + process.pid + '.py');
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

OURS = ['scripts/land.py']
out = {
  'ledger_only': m.move_touches_ours('.', 'a' * 40, 'b' * 40, OURS, git=fake(['rounds/NUMBERS.md'])),
  'ledger_and_code': m.move_touches_ours('.', 'a' * 40, 'b' * 40, OURS, git=fake(['rounds/NUMBERS.md', 'scripts/land.py'])),
  'code_only': m.move_touches_ours('.', 'a' * 40, 'b' * 40, ['index.html'], git=fake(['index.html'])),
  'nothing_moved': m.move_touches_ours('.', 'a' * 40, 'b' * 40, ['index.html'], git=fake([])),
}
print(json.dumps(out))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
// Round NUMBER: 11503 replaced the "only the ledger" whitelist with the general rule - a move is safe when none of the paths
// that moved are the round's own - and this guard now drives that rule with the same four cases. The answers invert because the
// function asks the opposite question: does the move touch what this round carries?
assert.equal(out.ledger_only, false, 'a base that moved only in the ledger does not touch this round, so it can be re-applied');
assert.equal(out.ledger_and_code, true, 'the ledger plus a real file this round carries is a conflict, and still refuses');
assert.equal(out.code_only, true, 'a real file this round carries is a conflict, and still refuses');
assert.equal(out.nothing_moved, false, 'and nothing moved is not a move at all');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const site = /if _stale and args\.prep and not move_touches_ours\(root, args\.base, _stale\[0\], _ours\):/.test(src);
assert.ok(site, 'the re-apply happens only when a prep can put the round back');
assert.ok(/subprocess\.run\(\['git', 'reset', '--hard', '-q', _stale\[0\]\]/.test(src), 'and the tree is reset to the tip it is landing on');
assert.ok(/args\.base = _stale\[0\]/.test(src), 'and the landing carries on against that tip');
console.log('PASS a base that moved only in the ledger is re-applied, and any other move still refuses');
