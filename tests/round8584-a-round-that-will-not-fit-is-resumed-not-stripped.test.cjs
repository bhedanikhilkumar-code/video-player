// Round 8584 (worker 4, from main through three lanes losing rounds to the same wall). The call budget is not a choice - it is what a
// lane's shell allows - so this round does not raise it. It turns the gate's own measured seconds into the number a lane needs before
// deciding to run detached, and it writes down the order to reach for things in: a longer call, then --resume, never --no-guards for
// time. w2 landed 9707 with --no-guards because a cold bundle round needs about 125 s and the window is 118 s, which is the wrong
// escape hatch and the one a lane reaches for at the end of a run.
//
// The arithmetic is checked as arithmetic; the page is checked as a presence check, which is the weakest kind and is named as such.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const py = `
import sys, json
sys.path.insert(0, "scripts")
import importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
print(json.dumps({
  "free_25": m.wall_needed(24.7, False),
  "held_25": m.wall_needed(24.7, True),
  "held_90": m.wall_needed(90.0, True),
  "budget": m.CALL_BUDGET, "min_wait": m.MIN_WAIT, "reserve": m.LOCK_RESERVE,
}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', py], { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

assert.equal(r.free_25, 25 + r.reserve + 5, 'a free lock needs the gate, the commit and the margin: ' + JSON.stringify(r));
assert.equal(r.held_25, 25 + r.min_wait + r.reserve + 5, 'a held lock adds the wait: ' + JSON.stringify(r));
assert.ok(r.held_90 > r.budget, 'and a bundle-sized gate does not fit this call at all: ' + JSON.stringify(r));
assert.ok(r.free_25 <= r.budget, 'while a docs-sized gate on a free lock does: ' + JSON.stringify(r));

const page = fs.readFileSync(path.join(root, 'docs', 'guard-discipline.md'), 'utf8');
for (const [re, what] of [
  [/A landing that will not fit in one call is resumed, not stripped/, 'the resume rule'],
  [/Never `--no-guards` for time/, 'the rule that --no-guards is not a way to save time'],
  [/Running it detached does not work, and this page said it did/, 'the correction: detached does not survive a lane shell'],
  [/detached\s+child processes were terminated after bash returned/, 'with the runtime message that proves it'],
  [/runtime is a\s+landing parameter/, 'and that a guard own runtime is a landing parameter'],
  [/24\.5 s and 24\.7 s/, 'the measured gate cost'],
  [/at load average 1\.70 to 1\.79/, 'with its provenance'],
  [/that finishes the merge with the guard\s+stage intact/, 'and the resume path keeping the guards'],
  [/Welcome to Video Player/, 'the coachmark that makes a measurement of the veil'],
  [/Dismiss it with its own `Skip` button first/, 'and how to get past it'],
]) assert.match(page, re, 'the page carries ' + what);

console.log('round8584: a round that will not fit is resumed rather than stripped, and the gate\'s own seconds say so before the lock');
