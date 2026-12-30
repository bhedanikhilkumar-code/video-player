#!/bin/bash
# Round 12900 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12900.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12900.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12900 (w11): the play pill on a list row follows the count' > /tmp/msg12900
cp /tmp/msg12900 /tmp/title12900
cat > /tmp/body12900 <<'BODY'
Round 12900 (w11): the play pill on a list row follows the count the app holds.

Round 252 put a ▶ pill on every list row carrying the on-device play count when a video has been played more than once, so
a row reading "▶ 2" is the app telling a person it played that video twice. The pill is drawn with the row. The play
counter (round 7539) writes the store and repaints the stats card, and nothing repaints the rows, so a row already on
screen keeps the number it was drawn with.

Measured on the base with the fake player: six starts across two videos (A, B, A, A, B, A) leave vp-stats.v1 at A plays 3
and B plays 2, the stats card beside the rows reading "3 plays" and "2 plays", and A's history row still reading "▶ 2". The
next load, which rebuilds the list, draws "▶ 3". The number was never lost, only stale, which is why no single surface
looked wrong on its own - the same shape as the count line that read 0/2 while two rows were watched.

The repair is the row builder's own rule applied again: paintPlayBadges12900(id) fills the pill in place from the store on
every counted play, and removes it when a count is back under two. It is the idiom paintChans468 already uses for a row's
channel line learned later, so no new mechanism was added for one badge.

Not claimed: the play counter's own rule (round 7539) skips a start when the same video is loaded again with no other video
in between, so A, A is one play - measured, a fourth consecutive load of A left plays at 2. Whether that is the intent is
not settled here: the round that wrote the rule says a start after the video ended counts and a resume after a pause does
not, and a fresh load of the same video is neither. That is its own round.

Guard: tests/round12900-the-play-pill-on-a-row-follows-the-count.browser.cjs. Six plays, then the store, the card and both
rows read side by side: red on the base on the row's number ("▶ 2" against a store of 3), green with the repair. Lane note:
docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12900 --base "$BASE" \
  --message-file /tmp/msg12900 --title-file /tmp/title12900 --body-file /tmp/body12900 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12900.cjs scripts/land-12900.sh scripts/patch-12900.py \
    tests/round12900-the-play-pill-on-a-row-follows-the-count.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12900.py \
  --test tests/round12900-the-play-pill-on-a-row-follows-the-count.browser.cjs \
  --prep "node scripts/prep-12900.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
