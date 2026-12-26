#!/bin/bash
# Round 12915 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12915.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12915.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12915 (w11): Save this moment is unavailable at the 30-moment cap' > /tmp/msg12915
cp /tmp/msg12915 /tmp/title12915
cat > /tmp/body12915 <<'BODY'
Round 12915 (w11): Save this moment is visibly unavailable at the 30-moment cap.

A video keeps 30 moments. At 30 the Save chip stayed live and answered "Moment list is full (30)." only after the press, so
the rule was learned by failing at it instead of by reading it - an honest state, but not a legible one. Measured on the
base: 30 moments seeded, video open, the chip enabled with no reason line, the sentence appearing only in the toast after a
tap.

The chip is disabled at the cap now and carries that same sentence as its reason through the card's own why mechanism, so
the state is read before the press. The sentence is not new copy - the toast already used it and it already has its Hindi
and Gujarati rows. Below the cap nothing changes: this is the one control in the row that has to stay live with no moments,
because it is the control the row's own reason names, and the guard checks both halves. The click handler keeps its guard,
because a moment added in another tab can reach the cap between paints.

Guard: tests/round12915-save-this-moment-is-unavailable-at-the-cap.browser.cjs. At 30 moments the chip is disabled and its
reason is "Moment list is full (30)."; with two moments it is live with no reason. Red on the base on the first step
(enabled where it should be unavailable), green with the repair. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12915 --base "$BASE" \
  --message-file /tmp/msg12915 --title-file /tmp/title12915 --body-file /tmp/body12915 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12915.cjs scripts/land-12915.sh scripts/patch-12915.py \
    tests/round12915-save-this-moment-is-unavailable-at-the-cap.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12915.py \
  --test tests/round12915-save-this-moment-is-unavailable-at-the-cap.browser.cjs \
  --prep "node scripts/prep-12915.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
