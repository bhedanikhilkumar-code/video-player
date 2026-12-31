#!/bin/bash
# Round 13075 (queue lane) landing: a guard repair, no bundle change, nothing deleted.
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
node scripts/prep-13075.cjs "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (guard repair, no bundle)"
printf '%s\n' 'Round 13075 (guards): round8476 matches the refusal land.py prints, not one version of its prose' > /tmp/msg13075
cp /tmp/msg13075 /tmp/title13075
cat > /tmp/body13075 <<'BODY'
Round 13075 (queue lane, guard repair): tests/round8476-land-reapplies-a-conflicted-round.test.cjs is red on clean main, and it is stale, not the tool. It was made stale by round 12830, which rewrote the refusal this guard pinned - 8476 is the assertion, 12830 is the change that moved the sentence under it.

What it asserts: a fresh landing with no --base is refused and the refusal names --base. What it pinned: the exact sentence, "--base is required unless --resume names a pull request". Round 12830 rewrote that refusal to "--base is required. --branch and --base are named on every landing, and only --from-gate reads them from the report; --round exempts the message files and the file list, not these." The property still holds; the prose moved, so the guard read red on a tool that was right.

The repair matches the refusal rather than one version of it: /--base is required/ plus /--from-gate/, so the guard still proves the flag is named and where a landing does get its base, and it cannot be reddened again by a rewording. No change to land.py.

Three of the four guards in this slice passed on clean main before this round touched anything: round8508, round8563 and round11608 all pass at a51b2e2f, so this is one repair and not four. The reds that came up inside real landings tonight were this one plus the ones w4 and w16 have already fixed.

Three-way sentence, as the desk asked: stale. Not the app, not unmeasurable here - the tool prints the refusal correctly and the guard was reading an older sentence.

BODY
python3 scripts/land.py --lane queue --branch queue/round-13075 --base "$BASE" \
  --message-file /tmp/msg13075 --title-file /tmp/title13075 --body-file /tmp/body13075 \
  --files scripts/prep-13075.cjs scripts/land-13075.sh scripts/patch-13075.py \
    tests/round8476-land-reapplies-a-conflicted-round.test.cjs \
  --patch scripts/patch-13075.py \
  --test tests/round8476-land-reapplies-a-conflicted-round.test.cjs \
  --prep "node scripts/prep-13075.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
