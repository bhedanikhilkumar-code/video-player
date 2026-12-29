#!/usr/bin/env python3
"""Round 13433 (w9): the summary guard drives scripts/ci-summary.py, because the verdict moved out of the heredoc.

13362 moved the summary job's logic into scripts/ci-summary.py and made a superseded run exit 78 (neutral) instead of 0.
The guard that holds that rule still lifted the python block out of ci.yml at run time, so it has been red on main since -
it asserts "ci.yml still carries the summary job as a python heredoc", and it no longer does.

The rule the guard holds is unchanged: cancelled is not a verdict, a script that ran and failed is, a job that failed is, and
a run that was meant to execute every script and did not is. What changes is where it reads the logic from and what "not a
verdict" means: 78, not 0, so a superseded run can never read as green again.
"""
import sys

P = 'tests/ci-summary-a-cancelled-push-is-not-a-verdict.test.cjs'
s = open(P, encoding='utf-8').read()
if 'summaryScript' in s:
    print('apply: the guard already drives the script')
    raise SystemExit(0)

start = s.index('const OPEN = "          python3 - <<\'PY\'\\n";')
end = s.index("// Run the summary job's own logic")
s = s[:start] + '''const SCRIPT = path.join(ROOT, 'scripts/ci-summary.py');

// Round 13433 (w9): the verdict moved out of the workflow's heredoc into scripts/ci-summary.py, so this guard runs the
// script rather than lifting a block of YAML out of ci.yml. The rule it holds is unchanged; what changed is that a
// superseded run now exits 78 (GitHub reads that as neutral) instead of exiting 0, so "not a verdict" can never read as
// green again.
function summaryScript() {
  assert.ok(fs.existsSync(SCRIPT), 'the verdict is scripts/ci-summary.py');
  return SCRIPT;
}

''' + s[end:]

def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d matches)' % (why, s.count(old)))
    s = s.replace(old, new, 1)

must("""    const run = spawnSync('python3', ['-c', summaryBlock()], {""",
     """    const run = spawnSync('python3', [summaryScript()], {""", 'the runner')

must("""        JOB_RESULTS: JSON.stringify(jobs),
        EVENT_NAME: options.event,
        SCHEDULE: options.event === 'schedule' ? '17 2 * * *' : '',
        GITHUB_STEP_SUMMARY: summaryPath,""",
     """        JOB_RESULTS: JSON.stringify(jobs),
        EVENT_NAME: options.event,
        GITHUB_SHA: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        TIP_SHA: options.tip || 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        GITHUB_STEP_SUMMARY: summaryPath,""", 'the environment')

must("""  const r = verdict({ jobs: replaced, event: 'push', reported: 0 });
  assert.strictEqual(r.code, 0, 'the run stays green (' + r.code + '): ' + r.out.slice(-600));
  assert.match(r.summary, /Cancelled by a newer push, no verdict/, 'and the summary says why it has no verdict: ' + r.summary.slice(-600));""",
     """  const r = verdict({ jobs: replaced, event: 'push', reported: 0, tip: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' });
  assert.strictEqual(r.code, 78, 'the run is neutral, not green (' + r.code + '): ' + r.out.slice(-600));
  assert.match(r.summary, /No verdict: this run was superseded before it finished/, 'and the summary says why it has no verdict: ' + r.summary.slice(-600));
  assert.match(r.summary, /bbbbbbbb/, 'and names what superseded it: ' + r.summary.slice(-600));""",
     'the first replaced case')

must("""  const r = verdict({ jobs: replaced, event: 'push', expected: 4, reported: 2 });
  assert.strictEqual(r.code, 0, 'the run stays green (' + r.code + '): ' + r.out.slice(-600));
  assert.match(r.summary, /Cancelled by a newer push, no verdict/, 'and the summary says why: ' + r.summary.slice(-600));""",
     """  const r = verdict({ jobs: replaced, event: 'push', expected: 4, reported: 2, tip: 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' });
  assert.strictEqual(r.code, 78, 'the run is still neutral (' + r.code + '): ' + r.out.slice(-600));
  assert.match(r.summary, /No verdict: this run was superseded before it finished/, 'and the summary says why: ' + r.summary.slice(-600));""",
     'the second replaced case')

open(P, 'w', encoding='utf-8').write(s)
print('apply: the summary guard drives scripts/ci-summary.py and expects a neutral 78')
