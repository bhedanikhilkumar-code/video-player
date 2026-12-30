// Round 11601 (worker 4), from main and w9: a live lock vanished under w9's landing mid-flight - the beat answered 422
// "Reference does not exist" and the landing carried on. Two faults made that possible and both are pinned here.
//
// 1. A lane reclaims a lock whose holder names its own lane, so two lanes sharing a short name (the playlists lane passes
//    --lane w9, and w9's own lane is moments-notes-lyrics) delete each other's live locks. A corpse is only a corpse once it
//    has stopped beating: a live holder re-points the ref every LOCK_BEAT seconds, so a fresh lock is never reclaimable.
// 2. A beat that answers "Reference does not exist" printed "The landing carries on". Losing the lock means another lane can
//    be landing the same base at the same time, so the landing must stop before the commit, not after it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const file = path.join(os.tmpdir(), 'lockheld-' + process.pid + '.py');
fs.writeFileSync(file, `
import json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({
  'beat': m.LOCK_BEAT,
  'same_name_fresh': m.corpse_reclaimable('w9-round11505', 'w9', 5),
  'same_name_quiet': m.corpse_reclaimable('w9', 'w9', 120),
  'other_name': m.corpse_reclaimable('w2-round1', 'w9', 120),
  'no_name': m.corpse_reclaimable('', 'w9', 120),
}))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
assert.equal(out.same_name_fresh, false, 'a lock that is still beating is never reclaimed, even under this lane\'s own name - two lanes can share a name');
assert.equal(out.same_name_quiet, true, 'a lock under this lane\'s name that has stopped beating is its own killed caller and is reclaimed');
assert.equal(out.other_name, false, 'another lane\'s lock is never reclaimed, however old');
assert.equal(out.no_name, false, 'and a lock that names nobody is not assumed to be this lane\'s');

const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.ok(/def corpse_reclaimable\(holder, lane, age\)/.test(src), 'the reclaim decision is one function, so it can be read and proved');
assert.ok(/corpse_reclaimable\(holder, lane, age\)/.test(src), 'and the acquire path asks it rather than comparing names itself');
const lost = src.indexOf("_LOCK_LOST = True");
const commit = src.indexOf('sha, pr, title, stack_shas = push_and_merge(');
assert.ok(lost > 0, 'a lost lock is recorded when the beat finds the ref gone');
assert.ok(/if _LOCK_LOST:/.test(src), 'and the landing asks about it');
const ask = src.indexOf('if _LOCK_LOST:');
assert.ok(ask > 0 && ask < commit, 'before the commit, not after it: ' + ask + ' < ' + commit);
assert.ok(!/The landing carries on/.test(src), 'the sentence that told a lane to carry on without exclusivity is gone');
assert.ok(/def lock_holder_now\(tok\)/.test(src), 'the stop can name who holds the ref now');
assert.ok(/lock_holder_now\(tok\)\)/.test(src), 'and it does, so the next lane can tell a name collision from a stale break');
console.log('PASS a live lock is not reclaimed by name and a lost lock stops before the commit (beat ' + out.beat + ' s)');
