#!/bin/bash
# Round 13139 (w2) landing: two guard repairs, no bundle change, nothing deleted.
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
python3 scripts/prep-13139.py "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE (two guard repairs, no bundle)"
printf '%s\n' 'Round 13139 (w2): the two guards the slice found read what the app does' > /tmp/msg13139
cp /tmp/msg13139 /tmp/title13139
cat > /tmp/body13139 <<'BODY'
Round 13139 (w2, guard repairs): both guards the browser slice found red read an instrument that moved under them, and the
app is right in both. Test-only round: no bundle, no index.html, nothing deleted.

round10131-the-still-watching-timeout-answers-itself asked the link box which video the player had. The box keeps what the
person typed and the app fills it only when it is empty, so it still held the first video after the queue had moved to the
second: measured on the tip, #linkInput = ...watch?v=dQw4w9WgXcQ while the only youtube frame was embed/aqz-KE-bpKQ. It
reads the frame now (the reading 9868 and 12762 use) and the sentence is unchanged - the frame still names the video that
ended, so nothing played after it.

round9868-the-up-next-countdown-keeps-its-own-time measured the countdown from the first frame the bar was SEEN, with a
floor of (secs - 0.6) * 1000. On a loaded box a correct app read 4350 ms against a floor of 4400, on a band that carried
the bar's paint lag plus one 150 ms sampling step. The advance is now measured from the first sample carrying the app's own
"Next in 1s", within 600-1400 ms of it. Measured on the tip: 3s 1050 ms, 5s 900 ms.

Mutation proof on a throwaway copy of app-1, restored byte-identical after each run: the bar painted 650 ms after the
countdown starts reddens the OLD band at 3s with 2100 ms and passes the repaired guard; the queue advancing on the same
tick that prints "Next in 1s" reddens the repaired guard at 0 ms; ticks at 700 ms pass, and the note says so rather than
hiding it.

The lane note also carries two measured holds from the hunt: the local player's Repeat all does restart at the end of a
file (the half w2.md line 856 calls unmeasured), and the sheet's sc8 parenthetical is false with a YouTube video open,
which is round 13140's subject.

Three-way sentence: both guards were reading the wrong instrument. Not the app, and not unmeasurable here - each guard was
made red by a mutation of the app it is meant to catch, and the app was green before and after.
BODY
python3 scripts/land.py --lane w2 --branch w2/round-13139 --base "$BASE" \
  --message-file /tmp/msg13139 --title-file /tmp/title13139 --body-file /tmp/body13139 \
  --files tests/round10131-the-still-watching-timeout-answers-itself.browser.cjs \
    tests/round9868-the-up-next-countdown-keeps-its-own-time.browser.cjs \
    docs/lane-notes/w2.md docs/lane-notes.md \
    scripts/prep-13139.py scripts/land-13139.sh scripts/patch-13139.py \
  --patch scripts/patch-13139.py \
  --test tests/round10131-the-still-watching-timeout-answers-itself.browser.cjs \
  --test tests/round9868-the-up-next-countdown-keeps-its-own-time.browser.cjs \
  --prep "python3 scripts/prep-13139.py '$REPO'" --repo-dir "$REPO"
