#!/usr/bin/env python3
"""Round 13362 (w9): a cancelled run is neutral, a checked tip is not checked again, and every run says what it proved.

The summary job used to carry its verdict as an inline heredoc, and its replaced path ended in `raise SystemExit(0)` - exit
zero, a green run - so a push run whose shards were all cancelled by the next merge reported success while proving nothing.
That is how "main is green" got read off a run that never finished. Three changes:

1. The verdict is scripts/ci-summary.py, a script a guard can drive, with three outcomes: 0 green, 1 red, 78 neutral. GitHub
   maps 78 to a neutral conclusion, so a superseded run can never read as green again, and it names the sha that superseded it.
2. A cron every twenty minutes runs the gate only when the tip differs from refs/ci-checked/tip. That ref moves on any run
   that completed whatever its verdict, so a red tip costs one run rather than one every twenty minutes; refs/ci-verified/tip
   moves only on green, and the two being different is the standing signal that the tip is red.
3. Every run names the sha it proved and whether that sha was the tip when it started.

The refs move only from a run whose jobs all completed - not cancelled, not neutral - because a cancelled run moving
ci-checked would let the cron skip a tip that was never checked, which is the same defect one layer down.
"""
import shutil
import sys


def must(path, old, new, why):
    s = open(path, encoding='utf-8').read()
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it in %s (%d matches)' % (why, path, s.count(old)))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new, 1))


# The verdict ships next to this script and is copied into place, because the prep's reset would otherwise leave a file the
# round did not author - the same lesson 13330 wrote down about editing a guard by hand.
SRC = 'scripts/round-13362-ci-summary.py'
DST = 'scripts/ci-summary.py'
shutil.copyfile(SRC, DST)

WF = '.github/workflows/ci.yml'

# 1. The cron: every twenty minutes, and the run only when the tip has not already been checked.
must(WF, """  schedule:
    # 02:00 IST: the daily gate.
    - cron: '30 20 * * *'""",
     """  schedule:
    # Round 13362 (w9): the tip-verification cron. It fires every twenty minutes, and the first job compares the tip with
    # refs/ci-checked/tip: a tip that has already been checked costs nothing, whatever the answer was. A quiet period costs
    # nothing because the tip has not moved; a busy period costs one run per twenty minutes instead of one per merge.
    - cron: '*/20 * * * *'
    # 02:00 IST: the daily gate.
    - cron: '30 20 * * *'""",
     'the schedule')

# 2. The tip check, before any shard is spent.
must(WF, """  node:
    name: Node regressions (${{ matrix.shard }}/4)
    runs-on: ubuntu-latest""",
     """  tipcheck:
    # Round 13362 (w9): has this tip been checked already? The cron fires every twenty minutes; this job is the only thing
    # that runs when the answer is yes. refs/ci-checked/tip moves on every run that COMPLETED, whatever its verdict - so a
    # red tip is checked once, not every twenty minutes until someone fixes it. refs/ci-verified/tip moves only on green,
    # and the two being different is the standing signal that the tip is red.
    #
    # It moves only from a run whose jobs all completed: not cancelled, not neutral. A cancelled run moving ci-checked
    # would let the cron skip a tip that was never checked, which is the same defect one layer down.
    name: Is this tip already checked
    if: github.event_name == 'schedule'
    runs-on: ubuntu-latest
    timeout-minutes: 5
    outputs:
      run: ${{ steps.cmp.outputs.run }}
      tip: ${{ steps.cmp.outputs.tip }}
    steps:
      - name: Compare the tip with the last checked sha
        id: cmp
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          tip=$(gh api "repos/${{ github.repository }}/git/ref/heads/main" --jq .object.sha)
          echo "tip=$tip" >> "$GITHUB_OUTPUT"
          checked=$(gh api "repos/${{ github.repository }}/git/ref/ci-checked/tip" --jq .object.sha 2>/dev/null || true)
          if [ "$checked" = "$tip" ]; then
            echo "run=false" >> "$GITHUB_OUTPUT"
            echo "The tip $tip has already been checked; this fire spends no shards." >> "$GITHUB_STEP_SUMMARY"
          else
            echo "run=true" >> "$GITHUB_OUTPUT"
            echo "Checking tip $tip (last checked: ${checked:-never})." >> "$GITHUB_STEP_SUMMARY"
          fi
  node:
    name: Node regressions (${{ matrix.shard }}/4)
    needs: tipcheck
    if: github.event_name != 'schedule' || needs.tipcheck.outputs.run == 'true'
    runs-on: ubuntu-latest""",
     'the node job header')

must(WF, """  static:
    name: Inline syntax, assets, PWA and package
    runs-on: ubuntu-latest""",
     """  static:
    name: Inline syntax, assets, PWA and package
    needs: tipcheck
    if: github.event_name != 'schedule' || needs.tipcheck.outputs.run == 'true'
    runs-on: ubuntu-latest""",
     'the static job header')

must(WF, """  python:
    name: Python security, Bandit and dependency audit
    runs-on: ubuntu-latest""",
     """  python:
    name: Python security, Bandit and dependency audit
    needs: tipcheck
    if: github.event_name != 'schedule' || needs.tipcheck.outputs.run == 'true'
    runs-on: ubuntu-latest""",
     'the python job header')

must(WF, """  secrets:
    name: Gitleaks tracked-source secret scan
    runs-on: ubuntu-latest""",
     """  secrets:
    name: Gitleaks tracked-source secret scan
    needs: tipcheck
    if: github.event_name != 'schedule' || needs.tipcheck.outputs.run == 'true'
    runs-on: ubuntu-latest""",
     'the secrets job header')

# 3. The summary job: the script decides, and the refs are written from its verdict.
must(WF, """  summary:
    name: CI result and exact script counts
    if: always()
    needs: [node, static, python, secrets]
    runs-on: ubuntu-latest
    timeout-minutes: 5""",
     """  summary:
    name: CI result and exact script counts
    if: always()
    needs: [node, static, python, secrets]
    runs-on: ubuntu-latest
    timeout-minutes: 5
    # Round 13362 (w9): this job writes refs/ci-checked/tip and refs/ci-verified/tip, so it is the only job that needs to
    # write. Everything else stays read-only.
    permissions:
      contents: write""",
     'the summary job header')

OLD_PY_START = """      - name: Report every executed script and enforce complete coverage
        env:
          JOB_RESULTS: ${{ toJSON(needs) }}
          EVENT_NAME: ${{ github.event_name }}
          SCHEDULE: ${{ github.event.schedule }}
        run: |
          python3 - <<'PY'"""
s = open(WF, encoding='utf-8').read()
if OLD_PY_START not in s:
    sys.exit('apply: the summary step is not where this round expects it')
start = s.index(OLD_PY_START)
end = s.index('          PY\n', start) + len('          PY\n')
NEW_STEPS = """      - name: Read the tip this run is judged against
        id: tip
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          tip=$(gh api "repos/${{ github.repository }}/git/ref/heads/main" --jq .object.sha)
          echo "TIP_SHA=$tip" >> "$GITHUB_ENV"
      - name: Report every executed script and decide the verdict
        id: verdict
        env:
          JOB_RESULTS: ${{ toJSON(needs) }}
          EVENT_NAME: ${{ github.event_name }}
          GITHUB_SHA: ${{ github.sha }}
        run: |
          code=0
          python3 scripts/ci-summary.py || code=$?
          echo "code=$code" >> "$GITHUB_OUTPUT"
          exit $code
      - name: Write the refs the cron reads
        if: always()
        env:
          GH_TOKEN: ${{ github.token }}
        run: |
          # Round 13362 (w9): only a run whose jobs all completed moves these refs - not cancelled, not neutral.
          code="${{ steps.verdict.outputs.code }}"
          if [ "$code" != "0" ] && [ "$code" != "1" ]; then
            echo "No ref moves: this run did not complete (verdict code ${code:-none})." >> "$GITHUB_STEP_SUMMARY"
            exit 0
          fi
          put() {
            gh api -X PUT "repos/${{ github.repository }}/git/refs" -f ref="$1" -f sha="${{ github.sha }}" >/dev/null 2>&1 \\
              || gh api -X PATCH "repos/${{ github.repository }}/git/refs/${1#refs/}" -f sha="${{ github.sha }}" -f force=true >/dev/null
          }
          put refs/ci-checked/tip
          if [ "$code" = "0" ]; then put refs/ci-verified/tip; fi
          echo "Moved refs/ci-checked/tip to ${{ github.sha }}${code:+ }$([ "$code" = "0" ] && echo 'and refs/ci-verified/tip')." >> "$GITHUB_STEP_SUMMARY"
"""
s = s[:start] + NEW_STEPS + s[end:]
open(WF, 'w', encoding='utf-8').write(s)

print('apply: the verdict is a script, a cancelled run is neutral, and the cron checks a tip once')
