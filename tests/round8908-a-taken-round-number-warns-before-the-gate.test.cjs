// Round 8908 (worker 4), tooling: a round number that is already on origin/main is warned about at prep time.
//
// Round 8610 put the check inside the lock, immediately before the push, because a number free at prep time can be taken
// while the lane waits - that stays the authority. What it costs is a gate: three rounds in a row tonight paid about
// twenty seconds each to be told, after the gate had run, that the number was gone. The same read at prep time, as a
// warning that never refuses, moves the discovery to before the gate.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');

const PY = `
import sys, json
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

LOG = 'bebeaa8f2ff5f6a87c96f0531bc8e304970fca11 Round 8906, the landing desk lane. Docs only.'

def fake_git(output):
    class R: pass
    r = R(); r.returncode = 0; r.stdout = output
    return lambda *a: r

def warn(message, log, allow=None):
    return m.round_warning('/tmp', message, allow=allow, git=fake_git(log))

print(json.dumps({
    'taken': warn('Round 8906: something else entirely', LOG),
    'free': warn('Round 8908: a fresh number', LOG),
    'allowed': warn('Round 8906: the re-land', LOG, allow=True),
    'none': warn('no round number on this line', LOG),
    'body_mentions': warn('A subject with no number' + chr(10) + chr(10) + 'This repairs what Round 8906 left behind.', LOG),
}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', PY], { cwd: process.cwd(), encoding: 'utf8' }).trim().split('\n').pop());

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('a taken number is warned about, naming the number, the commit and where the refusal happens', () => {
  assert.ok(r.taken, 'a taken number produced no warning');
  assert.match(r.taken, /Round 8906|round 8906/, 'the warning names the number: ' + r.taken);
  assert.match(r.taken, /bebeaa8f/, 'and the commit already carrying it: ' + r.taken);
  assert.match(r.taken, /inside the lock/, 'and says the refusal itself happens inside the lock: ' + r.taken);
});

check('a free number, a re-land and a subject with no number all warn about nothing', () => {
  assert.equal(r.free, '', 'a free number warned: ' + r.free);
  assert.equal(r.allowed, '', '--allow-taken-round warned about a re-land: ' + r.allowed);
  assert.equal(r.none, '', 'a message with no number warned: ' + r.none);
});

check('the subject decides, not the body, so a body naming a taken round does not warn', () => {
  assert.equal(r.body_mentions, '', 'the body was searched: ' + r.body_mentions);
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');
