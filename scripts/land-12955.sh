#!/bin/bash
# Round 12955 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12955.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12955.cjs "$REPO" || exit 1
NEW5=$(grep -o 'app-5\.[0-9a-f]*\.js' index.html | head -1)
NEW1=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD5=$(git show HEAD:index.html | grep -o 'app-5\.[0-9a-f]*\.js' | head -1)
OLD1=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD1 $OLD5 new=$NEW1 $NEW5"
printf '%s\n' 'Round 12955 (w11): the own subtitle row says a refused file left the previous file alone' > /tmp/msg12955
cp /tmp/msg12955 /tmp/title12955
cat > /tmp/body12955 <<'BODY'
Round 12955 (w11): the own subtitle row says a refused file left the previous file alone.

Driving the own-subtitle row through the same five states as the <track> row turned this up, and it is the case the last
report named: with good.srt loaded, picking a .txt renamed .srt said only "No subtitle lines found in that file." The file
that was already loaded had not been touched - the +0.5 s chip straight after still worked on it and read "Subtitles
loaded: good.srt (3 lines) · Shifted by +0.5 s" - so a person could not tell whether the subtitles they were relying on
had survived, and they had. The <track> row beside it has said "Your previous subtitles are unchanged." for the same
refusal since round 499, so the same mistake told a person two different things depending on which row refused it.

One helper now composes every refusal this row makes - the wrong file, the empty file, the unreadable file and the file
over 600 KB - and adds that sentence only when a file really is still loaded, so a video with nothing loaded earns no
false reassurance. The language switch repaints the same way, and the sentence is in the table in Hindi and Gujarati.

The other states on this row: a valid file whose line is longer than any box loads whole ("Subtitles loaded: long.srt (1
line)", no cut); a second import over an existing one replaces and names the new file. Malformed timings are still wrong
here - "Subtitles loaded: bad.srt (3 lines)" for a five-line file, with no word about the two lines that went, although
this row has had a badTime count since round 9683 and the <track> row now names them. That is the next round.

Guard: tests/round12955-the-own-subtitle-row-says-the-previous-file-is-kept.browser.cjs. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12955 --base "$BASE" \
  --message-file /tmp/msg12955 --title-file /tmp/title12955 --body-file /tmp/body12955 \
  --files index.html "$NEW1" "$NEW5" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12955.cjs scripts/land-12955.sh scripts/patch-12955.py \
    tests/round12955-the-own-subtitle-row-says-the-previous-file-is-kept.browser.cjs \
  --delete "$OLD1" "$OLD5" --patch scripts/patch-12955.py \
  --test tests/round12955-the-own-subtitle-row-says-the-previous-file-is-kept.browser.cjs \
  --prep "node scripts/prep-12955.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
