#!/bin/bash
# CI tooling round (w2) landing: one workflow block and the guard that holds it. No bundle, nothing deleted.
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
python3 scripts/prep-ci-summary-verdict.py "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (CI summary job + its guard)"
printf '%s\n' 'CI (w2): a cancelled push is not a verdict, and the failing-job line reaches the summary' > /tmp/msgcisum
cp /tmp/msgcisum /tmp/titlecisum
cat > /tmp/bodycisum <<'BODY'
The CI summary job made two sentences it did not keep, and both are measured on the base by running its own python block
over stub inputs.

It called a replaced push run a failure: every job whose result was not success counted as failing, and this workflow
cancels a push run in progress when the next merge lands, so a cancelled push was reported as a failure. Run 50952539671
was exactly that - a cancelled push, nothing executed, summarised as 0 passed, 0 failed, 2231 missing under
Failing jobs: {"node": "cancelled", ...}. Five of the last six merges carried that red X, and the one run that did fail for
real was the hard one to find among them.

And its Failing jobs: line never reached the step summary: the summary was written before that line was added, so the log
said which job failed and the summary page did not.

A cancelled job is neutral on a push run now. A script that ran and failed, a job that failed for any other reason, and a
run that was meant to execute every script and did not, are all still failures - the guard holds all six cases, and three of
them are red on the base.

Test-only plus this one workflow edit: no bundle, no index.html, nothing deleted.
BODY
python3 scripts/land.py --lane w2 --branch w2/ci-summary-verdict --base "$BASE" \
  --message-file /tmp/msgcisum --title-file /tmp/titlecisum --body-file /tmp/bodycisum \
  --files tests/ci-summary-a-cancelled-push-is-not-a-verdict.test.cjs .github/workflows/ci.yml \
    docs/lane-notes/w2.md docs/lane-notes.md \
    scripts/prep-ci-summary-verdict.py scripts/land-ci-summary-verdict.sh scripts/patch-ci-summary-verdict.py \
  --patch scripts/patch-ci-summary-verdict.py \
  --test tests/ci-summary-a-cancelled-push-is-not-a-verdict.test.cjs \
  --prep "python3 scripts/prep-ci-summary-verdict.py '$REPO'" --repo-dir "$REPO"
