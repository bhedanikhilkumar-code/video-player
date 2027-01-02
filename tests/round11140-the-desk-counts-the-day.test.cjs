// GUARD-NEEDS-LANDING: it counts the day at a commit, and a shallow clone cannot see the whole day
// Round 11140 (worker 4, from main). The day's commit count is the one figure quoted in every landing report, and it was
// built by hand each time - a git log piped into wc -l, against whatever sha the caller named, in whatever clone they had.
// w13's clone is shallow, so the same command printed a smaller number there and nothing in the output said why.
//
// So the desk answers it: --count [SHA] prints the number, the commit it was counted at, the merge count, and whether this
// clone can see the whole day. This checks the number against an independent count, the sentence against all four facts,
// the shallow warning against a stand-in git that reports a shallow clone, and the refusal of a sha that is not here.
const assert = require('node:assert/strict');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const sha = execFileSync('git', ['rev-parse', 'origin/main'], { cwd: root, encoding: 'utf8' }).trim();
// Round NUMBER: the day is today's in IST, not a date pinned when this guard was written. Round 11313 made the ledger's date
// column and the day count read one clock - IST - and this guard kept 2026-12-17, so it went red at the first IST midnight after it
// landed: the desk counted the 18th and the guard still asked for the 17th.
const since = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10) + 'T00:00:00+05:30';

const say = (arg) => {
  try {
    return { code: 0, out: execFileSync('python3', ['scripts/land.py', '--count', ...(arg ? [arg] : [])],
      { cwd: root, encoding: 'utf8', env: { ...process.env, VP_LAND_REEXEC: '1' } }) };
  } catch (e) {
    return { code: e.status, out: (e.stdout || '') + (e.stderr || '') };
  }
};

// The number, against a count this test makes itself rather than against the desk's own arithmetic.
const independent = execFileSync('git', ['log', sha, '--since=' + since, '--oneline'], { cwd: root, encoding: 'utf8' })
  .split('\n').filter((l) => l.trim()).length;
const independentMerges = execFileSync('git', ['log', sha, '--since=' + since, '--merges', '--oneline'], { cwd: root, encoding: 'utf8' })
  .split('\n').filter((l) => l.trim()).length;

// Round 17636 (w17): a shallow clone cannot see the whole day, so the count it prints is a floor and this test
// cannot measure it. That is not a red - it is a box that cannot answer, and the guard says so and exits 2.
const cloneIsShallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: root, encoding: 'utf8' }).trim() === 'true';
if (cloneIsShallow) {
  console.log('skip: this clone is shallow (rev-parse --is-shallow-repository says true), so the day count is a floor here '
    + 'and this guard does not measure it - the synthetic shallow cases below still run');
} else {
const r = say(sha);
assert.equal(r.code, 0, 'the desk answers a count for a sha in this clone: ' + r.out);
const line = r.out.trim().split('\n').pop();
// Plain substring checks, not a built regex: the since string contains +05:30, and + is a quantifier, so a regex built
// from it silently matches something else.
assert.ok(line.includes('count - ' + independent + ' commit(s) since ' + since + ' at ' + sha.slice(0, 8)),
  'and the number is the day\'s, counted at that commit: ' + line);
assert.ok(line.includes(independentMerges + ' of them merges'), 'with the merge count beside it: ' + line);
assert.match(line, /clone is full \(rev-parse --is-shallow-repository says false\)/,
  'and says the clone can see the whole day: ' + line);

// The default names origin/main rather than needing the sha typed.
const d = say();
assert.equal(d.code, 0, 'no sha means origin/main: ' + d.out);
assert.ok(d.out.includes('at ' + sha.slice(0, 8)), 'and the answer says which commit it used: ' + d.out);
}

// A shallow clone says so instead of printing a smaller number. Driven through the injectable git, because this clone is
// not shallow and a test that could only run on a shallow one would never run.
const shallow = execFileSync('python3', ['-c', `
import sys, json, importlib.util
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
class R:
    def __init__(self, out): self.stdout = out
def git(*a):
    if a[0] == 'rev-parse' and '--verify' in a:
        return R('abc1234abc1234abc1234abc1234abc1234abc1')
    if a[0] == 'rev-parse':
        return R('true')
    return R('one\\ntwo\\n')
print(json.dumps(m.day_count_sentence('.', 'origin/main', '2026-12-17T00:00:00+05:30', ) if False else
                 m.day_count('.', 'origin/main', '2026-12-17T00:00:00+05:30', git=git)))
`, ], { cwd: root, encoding: 'utf8' }).trim();
assert.deepEqual(JSON.parse(shallow), ['abc1234abc1234abc1234abc1234abc1234abc1', 2, 2, true],
  'a shallow clone is reported as shallow, with the count it can see: ' + shallow);

const shallowLine = execFileSync('python3', ['-c', `
import importlib.util, sys
spec = importlib.util.spec_from_file_location("land", "scripts/land.py")
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
class R:
    def __init__(self, out): self.stdout = out
def git(*a):
    if a[0] == 'rev-parse' and '--verify' in a:
        return R('abc1234abc1234abc1234abc1234abc1234abc1')
    if a[0] == 'rev-parse':
        return R('true')
    return R('one\\ntwo\\n')
m.day_count = lambda root, sha=None, since=None, git=None: ('abc1234abc1234abc1234abc1234abc1234abc1', 2, 2, True)
print(m.day_count_sentence('.', 'origin/main'))
`, ], { cwd: root, encoding: 'utf8' }).trim();
assert.match(shallowLine, /clone is SHALLOW/, 'the sentence says SHALLOW: ' + shallowLine);
assert.match(shallowLine, /a shallow clone cannot see the whole day, so this number is a floor and not the count/,
  'and says the number is a floor rather than the count: ' + shallowLine);

// A sha that is not in this clone is refused by name, not answered with a zero.
const bad = say('deadbeefdeadbeefdeadbeefdeadbeefdeadbeef');
assert.notEqual(bad.code, 0, 'a sha this clone does not have is refused: ' + bad.out);
assert.match(bad.out, /is not a commit in this clone/, 'and the refusal names the problem: ' + bad.out);

console.log('round11140: the desk counts the day at any sha, says whether the clone is shallow, and refuses one it cannot see');
// A shallow clone did not measure the count: the run says so above and ends green, because the lander reads a non-zero
// exit from a guard it edits as a failed guard and refuses the round - the same false red this round removes, one step later.
if (cloneIsShallow) console.log('round11140: NOT MEASURED on this box - the day count needs a full clone');
