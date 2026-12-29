// Round 13370 (w19): a landing cleans up its own scratch tree, and clears what a killed call left behind.
//
// On 2026-12-22 one lane's landings left twenty scratch trees of about 0.7 GB each in /tmp and the box reached 84% of its
// cap. A full box fails the next landing with an error that says nothing about the cause, so the cost of one leaked tree is
// not its own size - it is the landing it kills tomorrow. Traps and finally blocks cover an exit; nothing covers a kill, so
// the directory is registered and removed on the way out AND a pre-flight sweep clears what a kill left behind. The age is
// the only safe signal: a tree younger than the limit may belong to a landing running right now, and removing another
// lane's tree mid-run breaks its round.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'scratch-' + process.pid + '.py');
fs.writeFileSync(file, `
import io, json, os, shutil, tempfile, time
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

out = {}

def attempt(fn):
    try:
        return fn()
    except Exception as e:
        return {'error': type(e).__name__ + ': ' + str(e)[:200]}

# A. a directory this landing made is removed on the way out, and a second cleanup is harmless.
def made_and_cleaned():
    d = m.scratch_dir('land-tooling-')
    existed = os.path.isdir(d)
    m.clean_scratch()
    gone = not os.path.exists(d)
    m.clean_scratch()
    return {'existed': existed, 'gone': gone, 'under_tmp': d.startswith(tempfile.gettempdir())}

out['cleaned'] = attempt(made_and_cleaned)

# B. the sweep removes a stale tree and leaves a fresh one and anything that is not a landing tree alone.
def swept():
    base = tempfile.mkdtemp()
    old = os.path.join(base, 'land-tooling-stale')
    fresh = os.path.join(base, 'land-base-fresh')
    other = os.path.join(base, 'not-a-landing-tree')
    for p in (old, fresh, other):
        os.makedirs(p)
        open(os.path.join(p, 'f'), 'w').write('x')
    two_hours = time.time() - 7200
    for p in (old, other):
        os.utime(p, (two_hours, two_hours))
    buf = io.StringIO()
    import contextlib
    with contextlib.redirect_stdout(buf):
        got = m.sweep_scratch(base, max_age=3600)
    return {'removed': got['removed'], 'kept': got['kept'],
            'stale_gone': not os.path.exists(old),
            'fresh_kept': os.path.exists(fresh),
            'other_kept': os.path.exists(other),
            'said': buf.getvalue().strip()[:200]}

out['swept'] = attempt(swept)
print(json.dumps(out))
`);
const raw = execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) });
const out = JSON.parse(raw.split('\n').filter((l) => l.startsWith('{')).pop());

const cleaned = out.cleaned;
assert.ok(!cleaned.error, 'a landing can make a scratch tree it owns: ' + (cleaned.error || ''));
assert.equal(cleaned.existed, true, 'the directory exists while the landing runs: ' + JSON.stringify(cleaned));
assert.equal(cleaned.under_tmp, true, 'and it is under the temp directory, not somewhere a sweep would miss: ' + JSON.stringify(cleaned));
assert.equal(cleaned.gone, true, 'and it is gone when the landing cleans up after itself: ' + JSON.stringify(cleaned));

const swept = out.swept;
assert.ok(!swept.error, 'the pre-flight sweep runs: ' + (swept.error || ''));
assert.equal(swept.stale_gone, true, 'a stale landing tree is removed: ' + JSON.stringify(swept));
assert.equal(swept.fresh_kept, true, 'a fresh one is left alone, because it may belong to a landing running now: ' + JSON.stringify(swept));
assert.equal(swept.other_kept, true, 'and anything that is not a landing tree is not touched: ' + JSON.stringify(swept));
assert.deepEqual(swept.removed, ['land-tooling-stale'], 'only the stale landing tree is named as removed: ' + JSON.stringify(swept));
assert.match(swept.said || '', /swept 1 stale landing tree/, 'and the line says what it did: ' + JSON.stringify(swept.said));

// C. the sweep runs before a landing creates anything, so the box is cleared before it is used.
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
const atSweep = source.indexOf('        sweep_scratch()');
const atLock = source.indexOf('_early = acquire_lock(');
assert.ok(atSweep > 0, 'the landing calls the sweep at its start: ' + atSweep);
assert.ok(atLock > 0 && atSweep < atLock, 'and before it takes the lock or makes anything: ' + JSON.stringify([atSweep, atLock]));
assert.equal(source.split('tempfile.mkdtemp(').length - 1, 1,
  'every landing scratch tree goes through scratch_dir, so every one of them is cleaned: ' + (source.split('tempfile.mkdtemp(').length - 1));

console.log('PASS a landing removes its own scratch tree, and the pre-flight sweep clears what a killed call left behind');
