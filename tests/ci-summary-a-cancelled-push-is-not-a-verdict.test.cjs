// The summary job in .github/workflows/ci.yml decides whether a run is red. It failed the run whenever any job's result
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
const SCRIPT = path.join(ROOT, 'scripts/ci-summary.py');

// Round 13433 (w9): the verdict moved out of the workflow's heredoc into scripts/ci-summary.py, so this guard runs the
// script rather than lifting a block of YAML out of ci.yml. The rule it holds is unchanged; what changed is that a
// superseded run now exits 78 (GitHub reads that as neutral) instead of exiting 0, so "not a verdict" can never read as
// green again.
function summaryScript() {
  assert.ok(fs.existsSync(SCRIPT), 'the verdict is scripts/ci-summary.py');
  return SCRIPT;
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
    const run = spawnSync('python3', [summaryScript()], {
      cwd: dir,
      encoding: 'utf8',
      env: Object.assign({}, process.env, {
        JOB_RESULTS: JSON.stringify(jobs),
        EVENT_NAME: options.event,
        GITHUB_SHA: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        TIP_SHA: options.tip || 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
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
  const r = verdict({ jobs: replaced, event: 'push', reported: 0, tip: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' });
  assert.strictEqual(r.code, 78, 'the run is neutral, not green (' + r.code + '): ' + r.out.slice(-600));
  assert.match(r.summary, /No verdict: this run was superseded before it finished/, 'and the summary says why it has no verdict: ' + r.summary.slice(-600));
  assert.match(r.summary, /bbbbbbbb/, 'and names what superseded it: ' + r.summary.slice(-600));
});

test('the same push run, after some scripts had reported and passed, is still not a verdict', () => {
  const r = verdict({ jobs: replaced, event: 'push', expected: 4, reported: 2, tip: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' });
  assert.strictEqual(r.code, 78, 'the run is still neutral (' + r.code + '): ' + r.out.slice(-600));
  assert.match(r.summary, /No verdict: this run was superseded before it finished/, 'and the summary says why: ' + r.summary.slice(-600));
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
