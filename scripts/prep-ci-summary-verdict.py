#!/usr/bin/env python3
"""CI tooling round (w2): re-apply onto the tree it is given and print the plan land.py's --prep reads.

No fetch, no reset: land.py takes the lock first and hands this the tree at the base the landing chose, then adopts the base
printed here. Test-only plus one workflow edit: no bundle, no index.html, nothing deleted.

Two things the summary job said and did not keep, both measured on the base by running its own python block over stub
inputs (tests/ci-summary-a-cancelled-push-is-not-a-verdict.test.cjs: cases 1, 2 and 4 are red there):

1. It called a replaced push run a failure. `failing` was every job whose result was not "success", and this workflow
   cancels a push run in progress when the next merge lands (concurrency.cancel-in-progress on push), so `cancelled`
   counted as failing. Run 50952539671 was exactly that: a cancelled push with nothing executed, summarised as
   "0 passed, 0 failed, 2231 missing" under "Failing jobs: {...cancelled}". Five of the last six merges to main carried
   that red X, and the one run that really failed was the hard one to find among them.
2. Its "Failing jobs:" line never reached the step summary. The summary was written before that line was added, so the
   log said which job failed and the summary page did not: case 4 asserts the summary names "secrets": "failure" and the
   base summary carries no such line at all.

The rule now: a cancelled job is neutral on a push run; a script that ran and failed is still a failure; a job that failed
is still a failure; a run that was meant to execute every script and did not is still a failure.
"""
import os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
base = run(['git', 'rev-parse', 'HEAD'])

WORKFLOW = '.github/workflows/ci.yml'
OLD = r"""          print(text)
          with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as f: f.write(text)
          jobs = json.loads(os.environ['JOB_RESULTS'])
          failing = {k: v['result'] for k, v in jobs.items() if v['result'] != 'success'}
          if failing:
              text += '\nFailing jobs: ' + json.dumps(failing)
              print(text)
          if failed or missing or len(results) != len(expected) or failing:
              raise SystemExit(1)
"""
NEW = r"""          jobs = json.loads(os.environ['JOB_RESULTS'])
          failing = {k: v['result'] for k, v in jobs.items() if v['result'] != 'success'}
          # A push run is replaced by the next merge - this workflow's concurrency group cancels a push run in
          # progress - so it can be killed with nothing executed. That is not a verdict about the code: counting it
          # as one put a red X on every merge and made the runs that did fail harder to find. A cancelled job is
          # neutral on a push run; anything that ran and failed is still a failure, and a run that was meant to
          # execute every script and did not is still a failure.
          cancelled = {k for k, v in jobs.items() if v['result'] == 'cancelled'}
          real_failing = {k: v for k, v in failing.items() if v != 'cancelled'}
          replaced = event == 'push' and bool(cancelled) and not failed and not real_failing
          if real_failing:
              text += '\nFailing jobs: ' + json.dumps(real_failing)
          if replaced:
              text += ('\nCancelled by a newer push, no verdict: '
                       + json.dumps({k: v['result'] for k, v in jobs.items()})
                       + '. Nothing that ran failed'
                       + ('; ' + str(len(results)) + ' script(s) had reported when it was replaced' if results else '')
                       + '.')
          elif not failed and (missing or len(results) != len(expected)):
              text += '\nA run that was meant to execute every script did not: ' + str(len(missing)) + ' missing.'
          print(text)
          with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as f: f.write(text + '\n')
          if failed or real_failing:
              raise SystemExit(1)
          if replaced:
              raise SystemExit(0)
          if missing or len(results) != len(expected):
              raise SystemExit(1)
"""

path = os.path.join(cwd, WORKFLOW)
text = open(path, encoding='utf-8').read()
if NEW in text:
    print('prep: the summary job already carries the change')
else:
    if text.count(OLD) != 1:
        raise SystemExit('prep: ci.yml: the summary tail was found %d times, expected 1' % text.count(OLD))
    open(path, 'w', encoding='utf-8', newline='\n').write(text.replace(OLD, NEW))
    print('prep: the summary job treats a replaced push run as no verdict')

GUARD = 'tests/ci-summary-a-cancelled-push-is-not-a-verdict.test.cjs'
GUARD_TEXT = r"""// The summary job in .github/workflows/ci.yml decides whether a run is red. It failed the run whenever any job's result
// was not "success" - but a push run is killed by ci.yml's own concurrency group the moment the next merge lands
// (cancel-in-progress: push), so it can die with nothing executed. That is not a verdict about the code, and treating it
// as one put a red X on every merge and hid the runs that did fail.
//
// The rule this guard holds: cancelled is neutral on a push run; a script that ran and failed is still a failure; a job
// that failed is still a failure; a run that was meant to execute every script and did not is still a failure.
//
// It runs the summary job's own python block, lifted out of the workflow at run time, against stub job results and a
// stub results tree - so it reads the real thing rather than a copy of it. On the base it is red: there, a cancelled
// push with nothing executed exits 1 and prints "Failing jobs: {"node": "cancelled", ...}".
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const WORKFLOW = path.join(ROOT, '.github/workflows/ci.yml');
const OPEN = "          python3 - <<'PY'\n";

function summaryBlock() {
  const text = fs.readFileSync(WORKFLOW, 'utf8');
  const open = text.indexOf(OPEN);
  assert.ok(open >= 0, 'ci.yml still carries the summary job as a python heredoc');
  const start = open + OPEN.length;
  const close = text.indexOf('\n          PY', start);
  assert.ok(close > start, 'the summary heredoc still closes with its own PY line');
  return text
    .slice(start, close)
    .split('\n')
    .map((line) => (line.startsWith('          ') ? line.slice(10) : line))
    .join('\n');
}

// Run the summary job's own logic over stub inputs and return the exit code and what it wrote to the step summary.
function verdict(options) {
  const jobs = options.jobs;
  const expected = options.expected === undefined ? 4 : options.expected;
  const reported = options.reported === undefined ? expected : options.reported;
  const failing = options.failing === undefined ? 0 : options.failing;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-summary-'));
  try {
    fs.mkdirSync(path.join(dir, 'tests'));
    for (let i = 0; i < expected; i += 1) {
      fs.writeFileSync(path.join(dir, 'tests', 't' + String(i).padStart(4, '0') + '.test.cjs'), '// stub\n');
    }
    fs.mkdirSync(path.join(dir, 'collected-results', 'node-0'), { recursive: true });
    const results = [];
    for (let i = 0; i < reported; i += 1) {
      results.push({ file: 'tests/t' + String(i).padStart(4, '0') + '.test.cjs', exit_code: i < failing ? 1 : 0 });
    }
    fs.writeFileSync(path.join(dir, 'collected-results', 'node-0', 'results.json'), JSON.stringify(results));
    const summaryPath = path.join(dir, 'step.md');
    fs.writeFileSync(summaryPath, '');
    const run = spawnSync('python3', ['-c', summaryBlock()], {
      cwd: dir,
      encoding: 'utf8',
      env: Object.assign({}, process.env, {
        JOB_RESULTS: JSON.stringify(jobs),
        EVENT_NAME: options.event,
        SCHEDULE: options.event === 'schedule' ? '17 2 * * *' : '',
        GITHUB_STEP_SUMMARY: summaryPath,
      }),
    });
    if (run.error) throw run.error;
    return { code: run.status, out: String(run.stdout) + String(run.stderr), summary: fs.readFileSync(summaryPath, 'utf8') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const replaced = {
  node: { result: 'cancelled' },
  static: { result: 'success' },
  python: { result: 'success' },
  secrets: { result: 'cancelled' },
};
const allPassed = {
  node: { result: 'success' },
  static: { result: 'success' },
  python: { result: 'success' },
  secrets: { result: 'success' },
};

test('a push run that a newer push replaced, with nothing executed, is not a verdict', () => {
  const r = verdict({ jobs: replaced, event: 'push', reported: 0 });
  assert.strictEqual(r.code, 0, 'the run stays green (' + r.code + '): ' + r.out.slice(-600));
  assert.match(r.summary, /Cancelled by a newer push, no verdict/, 'and the summary says why it has no verdict: ' + r.summary.slice(-600));
});

test('the same push run, after some scripts had reported and passed, is still not a verdict', () => {
  const r = verdict({ jobs: replaced, event: 'push', expected: 4, reported: 2 });
  assert.strictEqual(r.code, 0, 'the run stays green (' + r.code + '): ' + r.out.slice(-600));
  assert.match(r.summary, /Cancelled by a newer push, no verdict/, 'and the summary says why: ' + r.summary.slice(-600));
});

test('a script that ran and failed is still a verdict on a cancelled push', () => {
  const r = verdict({ jobs: replaced, event: 'push', expected: 4, reported: 2, failing: 1 });
  assert.strictEqual(r.code, 1, 'the run is red (' + r.code + '): ' + r.out.slice(-600));
});

test('a job that failed is still a verdict, even when another job was cancelled', () => {
  const jobs = { node: { result: 'cancelled' }, static: { result: 'success' }, python: { result: 'success' }, secrets: { result: 'failure' } };
  const r = verdict({ jobs: jobs, event: 'push', reported: 0 });
  assert.strictEqual(r.code, 1, 'the run is red (' + r.code + '): ' + r.out.slice(-600));
  assert.match(r.summary, /"secrets": "failure"/, 'and the summary names the job that failed: ' + r.summary.slice(-600));
});

test('the scheduled gate passes when every job passed and every script reported', () => {
  const r = verdict({ jobs: allPassed, event: 'schedule' });
  assert.strictEqual(r.code, 0, 'the run is green (' + r.code + '): ' + r.out.slice(-600));
  assert.doesNotMatch(r.summary, /no verdict/, 'and it carries no cancellation note: ' + r.summary.slice(-600));
});

test('a run that was meant to execute every script and did not is still red, cancelled or not', () => {
  const short = verdict({ jobs: allPassed, event: 'schedule', expected: 4, reported: 3 });
  assert.strictEqual(short.code, 1, 'a missing script is red on the gate (' + short.code + '): ' + short.out.slice(-600));
  const pushShort = verdict({ jobs: { node: { result: 'success' }, static: { result: 'success' }, python: { result: 'success' }, secrets: { result: 'success' } }, event: 'push', expected: 4, reported: 3 });
  assert.strictEqual(pushShort.code, 1, 'and a push run that ran but skipped a script is red too (' + pushShort.code + '): ' + pushShort.out.slice(-600));
});
"""
gpath = os.path.join(cwd, GUARD)
have = open(gpath, encoding='utf-8').read() if os.path.exists(gpath) else None
if have == GUARD_TEXT:
    print('prep: the guard is already in place')
else:
    open(gpath, 'w', encoding='utf-8', newline='\n').write(GUARD_TEXT)
    subprocess.run(['node', '--check', gpath], check=True)
    print('prep: the guard is in place')

NOTE_HEAD = '## CI tooling round (w2): a cancelled push is not a verdict\n'
NOTE = NOTE_HEAD + '\nNo page change: this round is the CI summary job, and the app is untouched. It is one round because it is one block, the job\nthat decides a run\'s colour, and it made two sentences it did not keep.\n\n**A replaced push run counted as a failure.** The job treated every job whose result was not `success` as failing, and\n`ci.yml` cancels a push run in progress when the next merge lands (`concurrency.cancel-in-progress` on push). So the run the\nnext push replaced was reported as a failure: run 50952539671, a cancelled push with nothing executed, was summarised as\n`0 passed, 0 failed, 2231 missing` under `Failing jobs: {"node": "cancelled", ...}`. Five of the last six merges to main\ncarried that red X, and the one run that did fail for real - the scheduled gate, 2173 passed and 58 failed - was the hard one\nto find among them. A cancelled job is neutral on a push run now. A script that ran and failed, a job that failed for any\nother reason, and a run that was meant to execute every script and did not, are all still failures.\n\n**The failing-job line never reached the summary.** The job wrote `GITHUB_STEP_SUMMARY` before it appended `Failing jobs:`, so\nthe log said which job failed and the summary page did not. It writes the finished text once now.\n\nThe guard is `tests/ci-summary-a-cancelled-push-is-not-a-verdict.test.cjs`. It lifts the summary job\'s own python block out of\n`ci.yml` at run time, so it reads the real thing rather than a copy, and runs it over stub job results and a stub results\ntree. Six cases; three are red on the base and all six are green with the fix:\n\n- a push run a newer push replaced, nothing executed: base exits 1, expected 0 (red)\n- the same push run after two scripts had reported and passed: base exits 1, expected 0 (red)\n- the summary of a run whose job genuinely failed names it: the base writes no such line to the summary at all (red)\n- a script that ran and failed on a cancelled push: red on the base too, and still red after the fix\n- the scheduled gate with every job passed and every script reported: green on both\n- a run that skipped a script: red on both\n\nThe honest negative: the two cases green on the base are green because the base was already right about them, and they are in\nthe guard so the fix cannot quietly widen - a cancelled push whose scripts ran and failed is still a verdict, and a push run\nthat ran but skipped a script is still a verdict.\n'
note = os.path.join(cwd, 'docs/lane-notes/w2.md')
have = open(note, encoding='utf-8').read()
if NOTE_HEAD in have:
    print('prep: w2.md already carries this section')
else:
    open(note, 'w', encoding='utf-8', newline='\n').write(have.rstrip('\n') + '\n\n' + NOTE)
    print('prep: appended the section to docs/lane-notes/w2.md')

index = os.path.join(cwd, 'docs/lane-notes.md')
n = len(re.findall(r'^## ', open(note, encoding='utf-8').read(), re.M))
body = open(index, encoding='utf-8').read()
row = re.search(r'^(\| \[w2\.md\]\(lane-notes/w2\.md\) \| )(\d+)( \|.*)$', body, re.M)
if not row:
    raise SystemExit('prep: docs/lane-notes.md has no w2 row to raise')
if int(row.group(2)) == n:
    print('prep: the w2 row already states %d sections' % n)
else:
    body = body[:row.start(2)] + str(n) + body[row.end(2):]
    open(index, 'w', encoding='utf-8', newline='\n').write(body)
    print('prep: the w2 row now states %d sections (was %s)' % (n, row.group(2)))

files = [GUARD, WORKFLOW, 'docs/lane-notes/w2.md', 'docs/lane-notes.md',
         'scripts/prep-ci-summary-verdict.py', 'scripts/land-ci-summary-verdict.sh', 'scripts/patch-ci-summary-verdict.py']
subprocess.run(['python3', 'scripts/mkpatch.py', 'scripts/patch-ci-summary-verdict.py', base] +
               [f for f in files if f != 'scripts/patch-ci-summary-verdict.py'], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ')   # an empty list, not the word none: land.py takes every token as a path to delete
print('patch scripts/patch-ci-summary-verdict.py')
