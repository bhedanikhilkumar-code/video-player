// GUARD-BUDGET: 15 s - one python driver over a fake api and a fake clock, no network and no sleeping.
//
// Round 12923 (w4): the Pages watch says what it is waiting for, before each wait.
//
// Three logs tonight - 12880, 12904, 12909 - show every phase done inside 32 s and then 86 s of silence to the wall, and the
// resume call reads the same check in about 6 s. The watch polls with growing delays and printed nothing between them, so the
// log stopped mid-sentence exactly when a lane was reading it to find out what happened.
//
// The property: a line before the watch starts naming what it is watching, a line before every wait naming the state it saw,
// the wait it is about to take and how much of the watch is left, and no wait without a line. A watch that settles on the
// first read must not print a waiting line at all, because a line for a wait that never happened is its own small lie.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const LAND = process.env.VP_LAND_PY || path.join(ROOT, 'scripts', 'land.py');

const DRIVER = `
import importlib.util, io, json, os, sys

LAND = ${JSON.stringify(LAND)}
spec = importlib.util.spec_from_file_location('land', LAND)
land = importlib.util.module_from_spec(spec)
spec.loader.exec_module(land)
# Round 16972 (w4): 13637 made the watch default off, so this driver turns it on where the watch is driven.
os.environ['VP_WATCH_PAGES'] = '1'
out = {}
out['has_watch'] = hasattr(land, 'watch_pages')

if out['has_watch']:
    real_api, real_sleep, real_phase = land.api, land.time.sleep, land.phase

    def drive(reads):
        # reads: a list of 'unsettled' / 'settled' the fake api returns, in order
        said = []
        slept = []
        seen = {'n': 0}
        def fake_api(method, path, body=None, tok=None):
            i = min(seen['n'], len(reads) - 1)
            seen['n'] += 1
            if reads[i] == 'settled':
                return {'check_runs': [{'name': 'Cloudflare Pages', 'status': 'completed', 'conclusion': 'success'}]}
            return {'check_runs': [{'name': 'Cloudflare Pages', 'status': 'in_progress', 'conclusion': None}]}
        def fake_sleep(s):
            slept.append(s)
        buf = io.StringIO()
        old = sys.stdout
        sys.stdout = buf
        try:
            land.api, land.time.sleep = fake_api, fake_sleep
            land.phase = lambda name: said.append('phase:' + name)
            value = land.watch_pages('abcdef1234567890', None, limit=60)
        finally:
            land.api, land.time.sleep, land.phase = real_api, real_sleep, real_phase
            sys.stdout = old
        return {'out': buf.getvalue(), 'slept': slept, 'phases': said, 'value': value, 'calls': seen['n']}

    out['settles_first'] = drive(['settled'])
    out['settles_third'] = drive(['unsettled', 'unsettled', 'settled'])
    out['never'] = drive(['unsettled'] * 40)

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

assert.equal(r.has_watch, true, 'watch_pages exists, so the watch is one function a guard can drive');

// it says what it is watching, before it watches
assert.match(r.settles_first.out, /watching the Pages check on abcdef12 for up to 60 s/,
  'the watch names what it is watching and for how long: ' + r.settles_first.out);

// a watch that settles at once does not announce a wait it never took
assert.deepEqual(r.settles_first.slept, [], 'a settled check sleeps not at all');
assert.doesNotMatch(r.settles_first.out, /has not settled yet/,
  'and does not print a waiting line for a wait that never happened: ' + r.settles_first.out);

// every wait is announced, with the state, the wait and the time left
assert.equal(r.settles_third.slept.length, 2, 'two unsettled reads means two waits: ' + JSON.stringify(r.settles_third.slept));
const waitLines = r.settles_third.out.split('\n').filter((l) => /has not settled yet/.test(l));
assert.equal(waitLines.length, r.settles_third.slept.length,
  'one line per wait, no more and no fewer: ' + JSON.stringify(waitLines));
assert.match(waitLines[0], /in_progress/, 'the line carries the state it saw: ' + waitLines[0]);
assert.match(waitLines[0], /read 1 of \d+/, 'and which read it was: ' + waitLines[0]);
assert.match(waitLines[0], /of the watch left/, 'and how much of the watch is left: ' + waitLines[0]);
assert.deepEqual(r.settles_third.phases, ['phase:pages', 'phase:pages'],
  'each wait also marks a phase, so it lands in the same series as every other step: ' + JSON.stringify(r.settles_third.phases));

// a check that never settles still ends, and says so
assert.ok(r.never.slept.length > 0, 'the never-settling case waits');
assert.equal(r.never.calls, r.never.slept.length, 'one read before each wait, and no read without one: ' + r.never.calls + ' vs ' + r.never.slept.length);
assert.match(r.never.out, /had not settled when this call stopped watching/,
  'and ends with its own line rather than silence: ' + r.never.out.slice(-200));

console.log('round 12923: the Pages watch says what it is waiting for, before each wait');
