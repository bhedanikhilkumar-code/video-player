// Round 10809 (w17): a guard that cannot finish inside its own budget is a failure, not a skip.
//
// The gate runs a sample of the guards that name a touched file, each inside the budget the guard declares for itself. When
// one ran over, land.py killed it and recorded a skip: the landing passed, the guard never ran, and the only trace was one
// line in a log nobody reads. That is how round9692 - 5.9 s of work against a 20 s declaration - came to be sampled on
// landing after landing without ever running.
//
// A guard killed beside five others may be the machine, so an over-run now gets the same one-alone retry a red gets. What
// this guard pins is the other half: when it still cannot finish, it is a BUDGET FAILURE that stops the landing, and the
// sentence says which guard and what to change.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');

// A NARROW fixture tree, because the guard stage refuses before it measures. guards_naming() runs a fit check first: the
// sample's declared budgets against call_seconds_left(), which is CALL_BUDGET (105 by default) less the 45 s the finish
// keeps back. Against the whole repository the 24 guards that name index.html declare up to 190 s between them, so this
// guard aborted with "this round's own sample does not fit this call" and the over-budget path below it never ran - the
// guard was measuring the fit refusal, not the budget failure it is named for. Two fixture guards declaring 2 s each fit
// inside the ~58 s the check leaves, so the run reaches the code under test.
const drive = (runner_body) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'round10809-'));
  fs.mkdirSync(path.join(fixture, 'tests'), { recursive: true });
  for (const name of ['a-one.test.cjs', 'b-two.test.cjs']) {
    fs.writeFileSync(path.join(fixture, 'tests', name),
      '// GUARD-BUDGET: 2 s - a fixture, so the sample fits the call\n' +
      // Round 10809 (w29): the match reads the source with its comments removed (round w13's rule), so a mention that lives
      // only in a comment is not a match key and this fixture was never a candidate - the guard measured an empty sample
      // and called it a selection failure. The mention is real code now, which is what a guard that reads a file looks like.
      // Round 15214 (w22): the fixture named "page.html" - a file no landing ever touches - so guard_match_keys(["index.html"])
      // matched nothing and the selection was empty, which is the failure this guard then reported. It names index.html, the
      // key the selection is driven with.
      'const page = require("node:path").join(__dirname, "..", "index.html");\n' +
      'module.exports = page;\n');
  }
  const program = [
    'import sys, json',
    'sys.path.insert(0, "scripts")',
    'import land, subprocess',
    'class R:',
    '    def __init__(self, rc): self.returncode = rc',
    'state = {"n": 0}',
    runner_body,
    'rep = {}',
    'ran, skipped, failed = land.guards_naming(sys.argv[1], ["index.html"], budget=1.0, runner=runner, report=rep)',
    'print(json.dumps({"ran": ran, "skipped": skipped, "failed": failed, "over": rep.get("over_budget"),',
    '                  "flaky": rep.get("flaky")}))',
  ].join('\n');
  try {
    // guards_naming prints what it is about to run before it runs it, so the answer is the last line of stdout, not all of it
    const out = execFileSync('python3', ['-c', program, fixture], { cwd: root, encoding: 'utf8' });
    return JSON.parse(out.trim().split('\n').pop());
  } finally {
    fs.rmSync(fixture, { recursive: true, force: true });
  }
};

const always = drive('def runner(path):\n    raise subprocess.TimeoutExpired(cmd="node", timeout=1)');
assert.ok(always.ran.length + always.failed.length + always.skipped.length > 0, 'the gate selected guards to run: ' + JSON.stringify(always).slice(0, 200));
assert.deepEqual(always.skipped, [], 'a guard that cannot finish inside its budget is not skipped: ' + JSON.stringify(always.skipped));
assert.ok(always.failed.length > 0, 'and it fails the landing: ' + JSON.stringify(always).slice(0, 300));
assert.ok((always.over || []).length === always.failed.length, 'every one of those failures is recorded as a budget failure: ' + JSON.stringify(always.over));
assert.ok(/\.test\.cjs$/.test(always.failed[0]), 'the failure names the guard: ' + JSON.stringify(always.failed[0]));

const once = drive('def runner(path):\n    state["n"] += 1\n    if state["n"] % 2:\n        raise subprocess.TimeoutExpired(cmd="node", timeout=1)\n    return R(0)');
assert.deepEqual(once.failed, [], 'a guard that finishes on the retry alone is not a failure: ' + JSON.stringify(once.failed));
assert.ok(once.ran.length > 0, 'it counts as run: ' + JSON.stringify(once).slice(0, 200));
assert.ok((once.flaky || []).length === once.ran.length, 'and it is recorded as having passed only on the retry: ' + JSON.stringify(once.flaky));

const fits = drive('def runner(path):\n    return R(0)');
assert.deepEqual(fits.failed, [], 'a guard that fits its budget passes: ' + JSON.stringify(fits.failed));
assert.deepEqual(fits.skipped, [], 'and is not skipped: ' + JSON.stringify(fits.skipped));
assert.equal(fits.ran.length, always.ran.length + always.failed.length, 'the same guards run in both cases');

const sentence = execFileSync('python3', ['-c',
  'import sys; sys.path.insert(0, "scripts"); import land; print(land.budget_failure_sentence("tests/round1-x.test.cjs", 20.0))'],
  { cwd: root, encoding: 'utf8' }).trim();
assert.match(sentence, /BUDGET FAILURE/, 'the sentence names the kind of failure: ' + sentence);
assert.match(sentence, /tests\/round1-x\.test\.cjs/, 'it names the guard: ' + sentence);
assert.match(sentence, /20\.0 s budget/, 'and the budget it could not fit: ' + sentence);
assert.match(sentence, /measure less|GUARD-BUDGET/, 'and what to change: ' + sentence);

console.log('PASS a guard that cannot finish inside its own budget fails the landing as a budget failure, and one that only needs the retry alone does not');
