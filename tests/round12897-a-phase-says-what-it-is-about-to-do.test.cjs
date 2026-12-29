// GUARD-BUDGET: 15 s - one python driver that patches three functions in-process and records the order they run.
//
// Round 12897 (w4): a phase says what it is about to do before it does it.
//
// 12891 and 12893 both ended their logs after `phase branch`, with no lock phase at all. The phase that names the release is
// printed AFTER the release, and the release is what a cut interrupts - so the line that exists to diagnose a cut landing was
// missing on the two landings that were cut. The claim had the same shape.
//
// The cases that must hold: the "about to" line is written BEFORE the work runs, the phase that already exists still runs
// after it under its old name (so every earlier measurement stays comparable), a cut during the work still leaves the
// "about to" line on the stream, and the empty case (no numbers to give back) is still an accept.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, io, json, sys

LAND = ${JSON.stringify(LAND)}
spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
out = {}
out['has_helpers'] = hasattr(land, 'phase_before') and hasattr(land, 'release_claims_phased')

if out['has_helpers']:
    def drive(fn, cut=False):
        order = []
        real_phase, real_release, real_clear = land.phase, land.release_lock, land.clear_own_claim
        def fake_phase(name):
            order.append('phase:' + name)
        def fake_release(tok, landed=None, lane=None):
            order.append('release_lock')
            if cut:
                raise KeyboardInterrupt('the wall landed here')
            return True
        def fake_clear(tok, n, lane):
            order.append('clear:%s' % n)
            if cut:
                raise KeyboardInterrupt('the wall landed here')
            return True
        buf = io.StringIO()
        old = sys.stdout
        sys.stdout = buf
        try:
            land.phase, land.release_lock, land.clear_own_claim = fake_phase, fake_release, fake_clear
            try:
                value = fn()
            except KeyboardInterrupt:
                value = 'cut'
        finally:
            land.phase, land.release_lock, land.clear_own_claim = real_phase, real_release, real_clear
            sys.stdout = old
        return order, buf.getvalue(), value

    out['lock_order'], out['lock_said'], _ = drive(lambda: land.release_lock_phased(None))
    out['claim_order'], out['claim_said'], out['claim_value'] = drive(lambda: land.release_claims_phased(None, [12893, 12894], 'w4/round-12893'))
    out['empty_order'], _, out['empty_value'] = drive(lambda: land.release_claims_phased(None, [], 'w4/round-12893'))
    out['cut_order'], out['cut_said'], out['cut_value'] = drive(lambda: land.release_lock_phased(None), cut=True)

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

assert.equal(r.has_helpers, true, 'phase_before and release_claims_phased exist, so the order is one thing a guard can drive');

// the lock: about-to, the work, then the phase that was always there
assert.deepEqual(r.lock_order, ['phase:unlock', 'release_lock', 'phase:lock'],
  'the lock says it is about to be released, releases, then records the phase it always did: ' + JSON.stringify(r.lock_order));
assert.match(r.lock_said, /giving the landing lock back/, 'and says it in words a reader can act on: ' + r.lock_said);

// the claim: the same shape, once per number
assert.deepEqual(r.claim_order, ['phase:unclaim', 'clear:12893', 'clear:12894', 'phase:claim'],
  'the claim says it is about to be released, releases each number, then records the phase: ' + JSON.stringify(r.claim_order));
assert.match(r.claim_said, /12893, 12894/, 'and names the numbers it is giving back: ' + r.claim_said);
assert.equal(r.claim_value, true, 'a clean release is still an accept');

// the empty case: nothing to give back is still an accept, and still says so
assert.deepEqual(r.empty_order, ['phase:unclaim', 'phase:claim'], 'nothing to release still prints both phases: ' + JSON.stringify(r.empty_order));
assert.equal(r.empty_value, true, 'and is still an accept');

// the case the round exists for: a cut during the release still leaves the about-to line on the stream
assert.deepEqual(r.cut_order, ['phase:unlock', 'release_lock'], 'the cut lands during the release: ' + JSON.stringify(r.cut_order));
assert.match(r.cut_said, /giving the landing lock back/, 'and the log still says what it was doing when it was cut: ' + JSON.stringify(r.cut_said));

console.log('round 12897: a phase says what it is about to do before it does it');
