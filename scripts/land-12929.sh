#!/bin/bash
# Round 12929 (queue lane) landing: a lane-note round, no app change, no bundle rename, nothing deleted.
#
#   sh scripts/land-12929.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-12929.cjs "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (lane note only)"

printf '%s\n' 'Round 12929 (queue): two closures and a harness fact from the queue seam' > /tmp/msg12929
cp /tmp/msg12929 /tmp/title12929
cat > /tmp/body12929 <<'BODY'
Round 12929 (queue lane): no app change. Three things this lane measured tonight and deliberately did not change, written into the lane note so nobody repaints a control that already works.

1. The mode row already answers "what is on". A chip carrying aria-pressed="true" reads background rgba(58, 138, 119, 0.22), color color(srgb .132 .314 .271) and a 1.5px rim; a chip that is off, and every action chip, reads background rgba(0, 0, 0, 0) and color rgb(31, 26, 28). Count the teal fills and you have the number of modes on. Checked for shuffle, skip-shorts, auto-next and stop-after, each switched on in turn. The actions carry no aria-pressed at all, so they stay plain by construction.

2. "Alert at the end" is gated on the notification permission, not dead. The handler turns it on only when Notification.permission is granted, calls requestPermission() when it is default, and toasts that notifications are blocked when it is denied - and 12895 already made the label read "blocked" or "needs permission" rather than "on". Measured both ways on one page: at default the chip stayed off with aria-pressed false and said nothing; after granting notifications the same click read on, set aria-pressed true, stored prefs.qEndAlert355 and toasted "Notifications allowed."

3. The harness fact that made those two look like defects: in headless Chrome an unresolved requestPermission() leaves the chip silent, so a guard that clicks it without granting notifications measures nothing and reads exactly like a dead handler. Grant on the context first - p.context().grantPermissions(["notifications"]) - and then click for real. The download alert chip (12885) is in the same family.

Both closures share a shape worth carrying into the next round: a control that asks for something the person cannot give from where they are. In one case the app was already honest about it; in the other it had been made honest an hour earlier.

BODY

python3 scripts/land.py --lane queue --branch queue/round-12929 --base "$BASE" \
  --message-file /tmp/msg12929 --title-file /tmp/title12929 --body-file /tmp/body12929 \
  --files docs/lane-notes.md docs/lane-notes/queue.md \
    scripts/prep-12929.cjs scripts/land-12929.sh scripts/patch-12929.py \
  --patch scripts/patch-12929.py \
  --test tests/round11239-the-queue-undo-ratchet.test.cjs \
  --prep "node scripts/prep-12929.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
