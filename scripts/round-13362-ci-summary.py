#!/usr/bin/env python3
"""The CI gate's verdict, in one place a test can drive.

Round 13362 (w9). The summary job used to carry this as an inline heredoc inside .github/workflows/ci.yml, which meant the
one thing that decides whether main is green could only be exercised by pushing to main. It is a script now, and the workflow
calls it.

Three outcomes, and the third is the one this round adds:

  0   green: every job succeeded and every expected script reported. The run proved the commit.
  1   red: something failed, or a script that should have run did not.
  78  neutral: the run was superseded before it finished. GitHub maps 78 to a neutral conclusion, so a cancelled run can
      never read as green again - which it did until this round, because the replaced path exited 0.

Every outcome names the sha the run proved and whether that sha was the tip when the run started, because a run that proves
a commit somebody has already replaced is still evidence about that commit; the problem was only ever a run that proved
nothing while looking like it had proved something.

Environment: JOB_RESULTS (the needs JSON), EVENT_NAME, GITHUB_SHA, TIP_SHA (optional), GITHUB_STEP_SUMMARY (optional),
RESULTS_DIR (default collected-results), TESTS_DIR (default tests).
"""
import json
import os
import sys
from pathlib import Path

GREEN, RED, NEUTRAL = 0, 1, 78


def main():
    event = os.environ.get('EVENT_NAME') or 'push'
    proved = (os.environ.get('GITHUB_SHA') or '').strip()
    tip = (os.environ.get('TIP_SHA') or '').strip()
    results_dir = Path(os.environ.get('RESULTS_DIR') or 'collected-results')
    tests_dir = Path(os.environ.get('TESTS_DIR') or 'tests')

    expected = {str(p) for p in sorted(tests_dir.glob('*.test.cjs'))}
    results = [r for p in results_dir.rglob('results.json') for r in json.loads(p.read_text())]
    actual = {r['file'] for r in results}
    status_of = lambda r: r.get('status') or ('pass' if r['exit_code'] == 0 else 'fail')
    passed = sum(status_of(r) == 'pass' for r in results)
    skipped = [r for r in results if status_of(r) == 'skip']
    failed = len(results) - passed - len(skipped)
    missing = sorted(expected - actual)

    text = ('## Regression script totals\n\n'
            f'{len(expected)} expected, {len(results)} executed: **{passed} passed, {failed} failed, '
            f'{len(skipped)} skipped**, {len(missing)} missing.\n\n')
    text += ('These are script counts, not assertion counts. Static TAP subtests and Python unittest cases are reported '
             'separately in their jobs.\n')
    if proved:
        text += f'\nThis run proves `{proved[:8]}`'
        text += (f', which was the tip when it started.' if not tip or tip == proved
                 else f', which was NOT the tip when it started (the tip was `{tip[:8]}`).')
        text += '\n'
    for r in results:
        if status_of(r) == 'fail':
            text += f"\n- FAIL: `{r['file']}`"
    for r in skipped:
        text += f"\n- SKIP: `{r['file']}` - {r.get('reason') or 'no reason recorded'}"
    for name in missing:
        text += f'\n- MISSING: `{name}`'

    jobs = json.loads(os.environ.get('JOB_RESULTS') or '{}')
    # A job that never ran because the tip was already checked is not a failure; it is the cron doing nothing.
    failing = {k: v.get('result') for k, v in jobs.items() if v.get('result') not in ('success', 'skipped')}
    skipped_jobs = {k for k, v in jobs.items() if v.get('result') == 'skipped'}
    cancelled = {k for k, v in jobs.items() if v.get('result') == 'cancelled'}
    real_failing = {k: v for k, v in failing.items() if v != 'cancelled'}
    if jobs.get('secrets', {}).get('result') == 'cancelled':
        text += ('\nThe secret scan has no verdict for this merge: a newer merge replaced this run, so this merge was never '
                 'scanned. The six-hourly full scan of main\'s tip (.github/workflows/secret-scan.yml) is the guarantee.')
    # Round 13362 (w9): a run replaced by a newer merge is not a verdict about the code, and it is not a pass either. It is
    # neutral, and it names what replaced it. Until this round the replaced path exited 0, so a run that proved nothing
    # reported green - which is how a cancelled run came to read as "main is green".
    replaced = bool(cancelled) and not failed and not real_failing
    # Round 13362 (w9): a cron fire that found the tip already checked runs no shards. That is a no-op, not a pass: it proved
    # nothing, and saying green would be the same lie in a quieter voice.
    no_op = bool(jobs) and not failing and len(skipped_jobs) == len(jobs)
    if real_failing:
        text += '\nFailing jobs: ' + json.dumps(real_failing)

    if failed or real_failing:
        verdict = RED
    elif no_op:
        verdict = NEUTRAL
        text += '\nNo verdict: this fire found the tip already checked, so no shard ran.'
    elif replaced:
        verdict = NEUTRAL
        text += ('\nNo verdict: this run was superseded before it finished'
                 + (f' by `{tip[:8]}`' if tip and tip != proved else '')
                 + '. Nothing that ran failed'
                 + (f'; {len(results)} script(s) had reported when it was replaced' if results else '')
                 + '.')
    elif missing or len(results) != len(expected):
        verdict = RED
        text += f'\nA run that was meant to execute every script did not: {len(missing)} missing.'
    else:
        verdict = GREEN

    print(text)
    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    if summary:
        with open(summary, 'a') as f:
            f.write(text + '\n')
    print('PROVED %s tip_at_start=%s verdict=%s' % (
        proved[:8] or '?', 'yes' if (not tip or tip == proved) else 'no',
        {GREEN: 'green', RED: 'red', NEUTRAL: 'neutral'}[verdict]))
    return verdict


if __name__ == '__main__':
    sys.exit(main())
