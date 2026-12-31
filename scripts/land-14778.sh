#!/bin/bash
# Round 14778 (w22) landing: the sweep leaves a record the repository keeps.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=900 VP_LAND_REEXEC=1 VP_LOCK_WAIT=600 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14778}
BASE=$(git rev-parse HEAD)
cat > /tmp/msg$N <<'MSG'
Round 14778 (w22): the sweep leaves a record the repository keeps
MSG
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: the sweep leaves a record the repository keeps. No user-facing change.

ci-regressions.py already records every script it ran - name, exit code, status and seconds - in
test-results/<kind>-<shard>/results.json, but that file lives on the box that ran the sweep and dies with it. A lane that needs the
red-on-main list, or a reader who wants to know whether a guard was run at all today, then has to run thousands of guards again.

scripts/sweep-record.py collects those shard files into docs/sweeps/YYYY-MM-DD.json: one row per guard with its kind, status and
seconds, plus totals. A guard that appears in two shards keeps the worse result, because a pass beside a fail is a fail until it is
explained - the guard pins that case, and the counting, directly.

Today's sweep travels with the round: docs/sweeps/2026-12-27.json, 23 guards (the node sample and one browser guard), all pass.

Red-first: the guard drives scripts/sweep-record.py, which the base does not have.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files scripts/sweep-record.py docs/sweeps/2026-12-27.json \
    tests/round$N-the-sweep-record-names-every-guard-it-ran.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round$N-the-sweep-record-names-every-guard-it-ran.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
