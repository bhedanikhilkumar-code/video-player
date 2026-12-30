// Round 11344 (worker 4), from main and w5. A landing whose heartbeat could not re-point the lock printed "it carries on" and
// committed anyway. A lock that cannot be re-pointed is one another lane may break as stale while this landing runs, so two
// commits can land where one was meant. The beat records the loss and the landing stops before the commit. The order of those
// two lines is the contract here, so the second assertion reads it out of the source and names both line numbers when it fails.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8').split('\n');
const commitAt = src.findIndex((l) => l.trim().startsWith('sha, pr, title, stack_shas = push_and_merge('));
const stopAt = src.findIndex((l) => l.trim() === 'if beat_lost():');
assert.ok(commitAt > 0, 'the commit call is where the guard expects it');
assert.ok(stopAt > 0, 'the landing reads the lost beat before it commits');
assert.ok(stopAt < commitAt, 'the read comes before the commit, never after (read ' + stopAt + ', commit ' + commitAt + ')');

// And the flag behaves: quiet on a healthy beat, set when a beat fails, and it stays set.
const file = path.join(os.tmpdir(), 'beat-' + process.pid + '.py');
fs.writeFileSync(file, `
import json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
before = m.beat_lost()
m._BEAT_LOST.set()
after = m.beat_lost()
print(json.dumps({"before": before, "after": after}))
`);
const out = JSON.parse(execFileSync('python3', [file], { cwd: root, encoding: 'utf8', env: Object.assign({}, process.env, { VP_LAND_REEXEC: '1' }) }).trim().split('\n').pop());
assert.equal(out.before, false, 'a fresh landing has not lost the lock');
assert.equal(out.after, true, 'and once a beat fails, the landing knows it');

// The message a stopped landing prints has to say what happened and what to do, or the lane retries blind.
const text = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');
assert.match(text, /Nothing was committed and nothing was pushed/, 'the refusal says nothing was pushed');
assert.match(text, /the lock could not be re-pointed/, 'and names the loss rather than the round');
console.log('PASS a landing that loses the lock stops before the commit (read ' + stopAt + ' < commit ' + commitAt + ')');
