// Round 11603 (worker 4), from main: only the rounds that can collide take the landing lock - the ones that rewrite the
// bundle, index.html, or the landing script. A test-only round runs free beside a bundle round, and the case that makes that
// safe is the fourth one here: a free-running round whose own files are clean, but whose moved set includes an app-*.js,
// refuses instead of re-applying. A lane that forgets to declare a bundle file loses one call; it must not be able to land a
// second bundle swap on top of somebody else's.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'contended-' + process.pid + '.py');
fs.writeFileSync(file, `
import json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

class Out:
    def __init__(self, text):
        self.stdout = text

def git_moved(paths):
    return lambda *a: Out('\\n'.join(paths) + '\\n')

print(json.dumps({
  'bundle': m.round_contends(['index.html', 'app-1.9f5f027003.js', 'tests/x.cjs']),
  'test_only': m.round_contends(['tests/round1-a.test.cjs', 'rounds/NUMBERS.md']),
  'land_py': m.round_contends(['scripts/land.py']),
  'forced': m.round_contends(['tests/x.cjs'], True),
  'forced_off': m.round_contends(['index.html'], False),
  'moved_bundle': m.moved_contended('.', 'a', 'b', git=git_moved(['app-1.9f5f027003.js', 'rounds/NUMBERS.md'])),
  'moved_clean': m.moved_contended('.', 'a', 'b', git=git_moved(['rounds/NUMBERS.md', 'docs/note.md'])),
}))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
assert.equal(out.bundle, true, 'a round that declares index.html or an app-*.js takes the lock');
assert.equal(out.test_only, false, 'a test and a ledger row do not take it, so that round runs free');
assert.equal(out.land_py, true, 'a round that edits the landing script takes it, because it changes how the next landing behaves');
assert.equal(out.forced, true, '--contends forces the lock for a round that declares nothing contended');
assert.equal(out.forced_off, false, 'and --no-contends runs free for a lane that knows the move cannot collide');
assert.deepEqual(out.moved_bundle, ['app-1.9f5f027003.js'], 'a free-running round sees a bundle file in the moved set');
assert.deepEqual(out.moved_clean, [], 'and sees nothing to refuse when the move is a ledger row or a doc');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(/if _contends and not args.check_only and not args.gate_only and not args.from_gate:/.test(src),
  'the early lock is entered only for a round that contends');
// Round NUMBER: 11608 changed what a free round gets. It used to be refused by a sentence about running free of the lock; now it
// is told it runs free and that the re-apply rule is what keeps it honest, and the protection is move_touches_ours() - a move that
// touches a path this round carries still refuses, whichever way the lock went. So the guard asserts the announcement, the rule
// that backs it, and that the announcement comes before the prep.
const announcement = src.indexOf('so it runs free of the landing lock and the re-apply ');
const reapply = src.indexOf('not move_touches_ours(root, args.base, _stale[0], _ours)');
const prepPrint = src.indexOf("print('land: running --prep before the first attempt");
assert.ok(announcement > 0, 'a free-running round is told it runs free, and what keeps it honest');
assert.ok(reapply > 0, 'and the re-apply rule that refuses a move touching this round is still there: ' + reapply);
assert.ok(announcement < prepPrint, 'the announcement comes before the prep: ' + announcement + ' < ' + prepPrint);
assert.ok(/--contends/.test(src) && /--no-contends/.test(src), 'both overrides exist');
console.log('PASS only a contended round takes the lock, and a free round refuses a contended move (bundle ' + out.bundle + ', test-only ' + out.test_only + ')');
