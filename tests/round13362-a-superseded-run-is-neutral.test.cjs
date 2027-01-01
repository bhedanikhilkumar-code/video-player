// Round 13362 (w9): a run that proved nothing never reports green.
//
// The summary job's replaced path ended in `raise SystemExit(0)`. Run 51085862402 is the receipt: four Node shards cancelled
// by the next merge, and the "CI result" job concluded success. Every "main is green" reading taken off a push run tonight
// came from that line.
//
// So this guard drives the verdict itself, through scripts/ci-summary.py, on synthetic inputs - a superseded run, a green
// run, a run whose scripts are missing, and a cron fire that found the tip already checked. It is a script rather than a
// heredoc precisely so that these four cases can be driven without pushing to main.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const TIP = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
const HEAD = 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';

const run = (jobs, { results = [], tests = ['a.test.cjs'], tip = TIP, sha = HEAD } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ci-summary-'));
  const testsDir = path.join(dir, 'tests');
  const resultsDir = path.join(dir, 'collected-results');
  fs.mkdirSync(testsDir, { recursive: true });
  fs.mkdirSync(resultsDir, { recursive: true });
  for (const t of tests) fs.writeFileSync(path.join(testsDir, t), '');
  if (results.length) {
    fs.writeFileSync(path.join(resultsDir, 'results.json'), JSON.stringify(results.map((r) => ({
      file: 'tests/' + r.file, exit_code: r.status === 'pass' ? 0 : 1, status: r.status, reason: r.reason, seconds: 1,
    }))));
  }
  const r = spawnSync('python3', [path.join(root, 'scripts', 'ci-summary.py')], {
    cwd: dir,
    encoding: 'utf8',
    env: {
      ...process.env,
      JOB_RESULTS: JSON.stringify(jobs), EVENT_NAME: 'push', GITHUB_SHA: sha, TIP_SHA: tip,
      RESULTS_DIR: 'collected-results', TESTS_DIR: 'tests', GITHUB_STEP_SUMMARY: 'summary.md',
    },
  });
  fs.rmSync(dir, { recursive: true, force: true });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
};

// 1. A superseded run is neutral, not green, and it names what superseded it.
{
  const r = run({ node: { result: 'cancelled' }, static: { result: 'cancelled' }, python: { result: 'success' },
    secrets: { result: 'cancelled' } });
  assert.equal(r.code, 78, 'a superseded run exits 78, which GitHub reads as neutral: ' + r.code + ' ' + r.out.slice(-400));
  assert.match(r.out, /No verdict: this run was superseded before it finished/, 'and says so: ' + r.out.slice(-500));
  assert.match(r.out, new RegExp('by `' + TIP.slice(0, 8) + '`'), 'naming the sha that superseded it: ' + r.out.slice(-500));
  assert.match(r.out, /tip_at_start=no/, 'and that it was no longer the tip: ' + r.out.slice(-300));
  assert.doesNotMatch(r.out, /verdict=green/, 'it never reports green: ' + r.out.slice(-300));
}

// 2. A run whose jobs all succeeded and whose scripts all reported is green.
{
  const r = run({ node: { result: 'success' }, static: { result: 'success' }, python: { result: 'success' },
    secrets: { result: 'success' } }, { results: [{ file: 'a.test.cjs', status: 'pass' }], tip: HEAD });
  assert.equal(r.code, 0, 'a complete green run exits 0: ' + r.out.slice(-400));
  assert.match(r.out, /verdict=green/, 'and says green: ' + r.out.slice(-300));
  assert.match(r.out, /tip_at_start=yes/, 'and that it proved the tip: ' + r.out.slice(-300));
}

// 3. A run whose scripts are missing is red, whatever the jobs said.
{
  const r = run({ node: { result: 'success' }, static: { result: 'success' }, python: { result: 'success' },
    secrets: { result: 'success' } }, { tests: ['a.test.cjs', 'b.test.cjs'], results: [{ file: 'a.test.cjs', status: 'pass' }] });
  assert.equal(r.code, 1, 'a script that should have run and did not is a failure: ' + r.out.slice(-400));
  assert.match(r.out, /MISSING/, 'and the summary names it: ' + r.out.slice(-400));
}

// 4. A cron fire that found the tip already checked proves nothing, and says nothing better than that.
{
  const r = run({ node: { result: 'skipped' }, static: { result: 'skipped' }, python: { result: 'skipped' },
    secrets: { result: 'skipped' } });
  assert.equal(r.code, 78, 'a no-op fire is neutral: ' + r.code + ' ' + r.out.slice(-400));
  assert.match(r.out, /found the tip already checked/, 'and says why no shard ran: ' + r.out.slice(-400));
}

// 5. A skipped job is not a failure when the others ran.
{
  const r = run({ node: { result: 'success' }, static: { result: 'success' }, python: { result: 'success' },
    secrets: { result: 'skipped' } }, { results: [{ file: 'a.test.cjs', status: 'pass' }] });
  assert.equal(r.code, 0, 'one skipped job does not turn a green run red: ' + r.code + ' ' + r.out.slice(-400));
}

// 6. The workflow uses the script, and the cron and the refs are wired to it.
{
  const wf = fs.readFileSync(path.join(root, '.github', 'workflows', 'ci.yml'), 'utf8');
  assert.match(wf, /python3 scripts\/ci-summary\.py/, 'the summary job runs the script rather than a heredoc');
  assert.match(wf, /\*\/20 \* \* \* \*/, 'a twenty-minute cron fires the tip check');
  assert.match(wf, /refs\/ci-checked\/tip/, 'and the checked ref is written');
  assert.match(wf, /refs\/ci-verified\/tip/, 'and the verified ref is written only on green');
  assert.doesNotMatch(wf, /SystemExit\(0\)/, 'the replaced path no longer exits zero anywhere in the workflow');
}

console.log('round 13362: a superseded run is neutral and names its successor, a no-op fire is neutral, and only a complete run is green');
