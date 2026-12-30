#!/bin/bash
# Round 13141 (w2) landing: three guard repairs, no bundle change, nothing deleted.
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
python3 scripts/prep-13141.py "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (three guard repairs, no bundle)"
printf '%s\n' 'Round 13141 (w2): three guards that measured a post, a third and a different box' > /tmp/msg13141
cp /tmp/msg13141 /tmp/title13141
cat > /tmp/body13141 <<'BODY'
Round 13141 (w2, guard repairs): three guards measured something that was not the app. Test-only round: no bundle, no
index.html, nothing deleted.

9748 posted duration 700 once and the fake's own tick re-reported state.duration (60), so the app was told 700 and put back
to 60 before the row was read - the guard measured its own post. Red on the tip: "on a 700 s video the same cue is inside
and nothing is claimed: ... 1 line starts after the video ends." The repair sets window.__fakeState.duration with the post.
Green after, and the note says this guard prints no PASS line on success, so its green reads as silence in a log.

12952 restated a 35% zone from before the pad's panels became halves. Red on the tip: "365px of 756px". The app draws what
its stylesheet says - width: calc(50% - 12px), 8 px in from the edge (app-1, round 12956's #r12956-gp-zones) - and the
double-tap boundary is the pad's own half (app-1:13705). Green after: "the pad draws two 365px zones of its 756px, and the
double-tap still lands".

12925 compared the wash to a rounded half of the pad's border box; the wash's right:50% resolves in the pad's padding box.
It passes on this box at 377 of 756 and the slice's 372 was a different box on a loaded machine. The guard reads the pad's
padding box now, and a mutation of the stylesheet (left wash stopping at 38%) reddens it at "flash 466px, half of 754px",
so the repair is not a rubber stamp.

Three-way sentence: all three guards were reading the wrong instrument. Not the app, and not unmeasurable - each was made
red on the tip or by a mutation of the app it is meant to catch.
BODY
python3 scripts/land.py --lane w2 --branch w2/round-13141 --base "$BASE" \
  --message-file /tmp/msg13141 --title-file /tmp/title13141 --body-file /tmp/body13141 \
  --files tests/round9748-the-youtube-row-names-lines-past-the-end.browser.cjs \
    tests/round12952-lane13-the-pad-draws-its-tap-zones.browser.cjs \
    tests/round12925-lane13-the-pad-flash-shows-which-half.browser.cjs \
    docs/lane-notes/w2.md docs/lane-notes.md \
    scripts/prep-13141.py scripts/land-13141.sh scripts/patch-13141.py \
  --patch scripts/patch-13141.py \
  --test tests/round9748-the-youtube-row-names-lines-past-the-end.browser.cjs \
  --test tests/round12952-lane13-the-pad-draws-its-tap-zones.browser.cjs \
  --test tests/round12925-lane13-the-pad-flash-shows-which-half.browser.cjs \
  --prep "python3 scripts/prep-13141.py '$REPO'" --repo-dir "$REPO" 2>&1 | tail -12
