// GUARD-BUDGET: 20 s - one python driver, and it finishes in about 1 s.
//
// Round 12838 (w4): a re-exec refuses a target whose main() ends early, and a landing that never merged exits non-zero.
//
// 12829 wrote helpers at column 0 inside main(). A def at column 0 ends the function it is written in, so main() stopped
// there, push_and_merge became a nested function nobody called, and three landings took the lock, ran their tests and
// exited 0 having committed nothing. The re-exec compares bytes, not shape, and exec'd into that file happily. Both
// failures are checked here against the real broken text from main, so the guard holds the failure that happened rather
// than a shape invented for the test.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import contextlib, importlib.util, io, json, subprocess
spec = importlib.util.spec_from_file_location('land', ${JSON.stringify(LAND)})
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)

out = {}
good = open(${JSON.stringify(LAND)}, encoding='utf-8').read()
broken = subprocess.run(['git', 'show', '292037e1:scripts/land.py'], capture_output=True, text=True).stdout
out['good_ok'] = land.reexec_target_ok(good)
out['broken_ok'] = land.reexec_target_ok(broken) if broken else None
out['garbage_ok'] = land.reexec_target_ok('this is not python')
out['no_main_ok'] = land.reexec_target_ok('def other():\\n    return 1\\n')

class Args(object):
    def __init__(self, **kw):
        self.gate_only = kw.get('gate_only', False)
        self.check_only = kw.get('check_only', False)
        self.resume = kw.get('resume', None)

def verdict(args, merged, last):
    land._PHASE['merged'] = merged
    land._PHASE['last'] = last
    buf = io.StringIO()
    code = None
    with contextlib.redirect_stdout(buf):
        try:
            land.require_merged(args)
        except SystemExit as e:
            code = e.code
    return code, buf.getvalue()

out['never_merged'] = verdict(Args(), False, 'took the landing lock, before the commit')
out['merged'] = verdict(Args(), True, 'merged')
out['gate_only'] = verdict(Args(gate_only=True), False, 'start')
out['check_only'] = verdict(Args(check_only=True), False, 'start')
out['resume'] = verdict(Args(resume=5012), False, 'start')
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

// the re-exec target: the real broken file from main is refused, a good one is accepted, garbage is refused
assert.equal(r.good_ok, true, 'a land.py whose main() runs to the end is a target worth exec-ing into');
assert.equal(r.broken_ok, false, 'the broken land.py on main at 292037e1 must be refused: ' + r.broken_ok);
assert.equal(r.garbage_ok, false, 'text that is not python is refused');
assert.equal(r.no_main_ok, false, 'a file with no main() is refused');

// the exit code: a landing that never merged says so, and one that did says nothing
assert.equal(r.never_merged[0], 9, 'a landing that never merged exits 9, got ' + r.never_merged[0]);
assert.ok(/without a commit and a merge/.test(r.never_merged[1]), 'and says what it did not do: ' + r.never_merged[1]);
assert.ok(/took the landing lock, before the commit/.test(r.never_merged[1]), 'and names the phase it reached: ' + r.never_merged[1]);
assert.equal(r.merged[0], null, 'a landing that merged exits normally: ' + r.merged[1]);
assert.equal(r.gate_only[0], null, 'a gate-only call is not a landing and exits normally: ' + r.gate_only[1]);
assert.equal(r.check_only[0], null, 'a check-only call exits normally: ' + r.check_only[1]);
assert.equal(r.resume[0], null, 'a resume finishes someone else\'s landing and exits normally: ' + r.resume[1]);

console.log('round 12838: a re-exec refuses a broken target, and a landing that never merged exits non-zero');
