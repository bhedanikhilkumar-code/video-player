#!/usr/bin/env python3
"""Round 13445 (w9): the tip check rides the release dispatch, because a schedule on this repo cannot be trusted.

13362 put the tip check behind a */20 cron. The run list says what that is worth here: the cron produced four runs in
twenty-four hours - 16:03, 21:50, 00:40 and 02:19 - rather than seventy-two, so it fires hours late and unpredictably. A gate
that may arrive three hours late is not a signal, and "never fires" would be the wrong thing to write because it is falsifiable.

So the check moves onto an event that does fire: Package and release runs on every versioned merge, and its last job now
dispatches the gate for the tip. A dispatch is never cancelled by a merge, so that run finishes. The cron stays in the file as
best effort, with the run list written into the comment as the evidence for why nothing depends on it.
"""
import sys

def must(path, old, new, why):
    s = open(path, encoding='utf-8').read()
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it in %s (%d matches)' % (why, path, s.count(old)))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))


CI = '.github/workflows/ci.yml'
must(CI, """    # Round 13362 (w9): the tip-verification cron. It fires every twenty minutes, and the first job compares the tip with
    # refs/ci-checked/tip: a tip that has already been checked costs nothing, whatever the answer was. A quiet period costs
    # nothing because the tip has not moved; a busy period costs one run per twenty minutes instead of one per merge.
    - cron: '*/20 * * * *'""",
     """    # Round 13362 (w9): the tip-verification cron, kept as best effort and not relied on.
    #
    # Round 13445 (w9): a schedule on this repository is delivered hours late and unpredictably, so nothing may depend on
    # this one. The run list is the evidence: this cron asks for seventy-two fires a day and produced four in twenty-four
    # hours - 2026-12-22T16:03Z, 21:50Z, 2026-12-23T00:40Z and 02:19Z - while the six-hourly secret scan it sits beside
    # ran once on schedule at 2026-12-22T23:07Z. Late and irregular is the behaviour, not a fault to fix here.
    #
    # What the tip check actually rides is the release dispatch: Package and release runs on every versioned merge and its
    # last job dispatches this workflow for the tip, and a dispatch is never cancelled by the next merge. So this cron is a
    # second chance, not the signal.
    - cron: '*/20 * * * *'""",
     'the cron entry')

PR = '.github/workflows/package-release.yml'
must(PR, """jobs:
  package:""",
     """jobs:
  package:""",
     'the package job')
s = open(PR, encoding='utf-8').read()
if 'verify-tip' not in s:
    s = s.rstrip('\n') + """

  verify-tip:
    # Round 13445 (w9): the tip check rides this event, not a cron. Package and release runs on every versioned merge, and
    # a dispatch is never cancelled by the next merge, so the gate it starts here finishes. On this repository a */20 cron
    # produced four runs in twenty-four hours (16:03, 21:50, 00:40, 02:19 on 22-23 December), which is why the signal hangs
    # off the release instead. The gate's own tip check then skips the shards if refs/ci-checked/tip already names this sha.
    needs: package
    runs-on: ubuntu-latest
    timeout-minutes: 5
    permissions:
      actions: write
      contents: read
    steps:
      - name: Dispatch the gate for the tip this release came from
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          tip=$(gh api "repos/${{ github.repository }}/git/ref/heads/main" --jq .object.sha)
          gh api -X POST "repos/${{ github.repository }}/actions/workflows/ci.yml/dispatches" -f ref=main
          echo "Dispatched the gate for tip $tip after releasing ${{ inputs.tag }}." >> "$GITHUB_STEP_SUMMARY"
"""
    open(PR, 'w', encoding='utf-8').write(s)
print('apply: the tip check rides the release dispatch and the cron says what it is worth')
