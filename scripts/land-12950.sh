#!/bin/bash
# Round 12950 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12950.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12950.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-3\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-3\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12950 (w11): the subtitle file card names the lines it could not read' > /tmp/msg12950
cp /tmp/msg12950 /tmp/title12950
cat > /tmp/body12950 <<'BODY'
Round 12950 (w11): the subtitle file card names the lines it could not read.

Driving the subtitle import through the five states turned this up. Measured on the base with a real six-second local file
in the player:

- A .txt renamed .srt: "No readable subtitles were found. Your previous subtitles are unchanged." Honest, and the file that
  was already loaded stayed.
- An empty file: the same sentence, the same behaviour.
- A valid file whose line is far longer than any caption box: 2127 characters in, 2127 characters in the cue. Nothing is
  cut, and there is no box on this path to cut it - the words go to the video as a <track>.
- A second import over an existing one: one track, labelled with the new name, one cue. It replaces, and the line names the
  file that is loaded now.
- A file over 2 MB: "That subtitle file is too large (over 2 MB).", previous subtitles kept.
- Malformed timings: the card was wrong here. A ten-line .srt with four timing lines the converter cannot normalise loaded
  as "Subtitles loaded: film.srt (6 lines)" - the six cues the browser kept - and said nothing about the four lines that
  were dropped. The row's count is the cues that survived, so on this file it read as a complete load.

The own-subtitle row beside it has named these since round 9683 ("N lines had a timing that could not be read."), so the
same file told a person two different things depending on which row loaded it. The count is one function beside the
converter, testing the same shape the converter tests, and the sentence is the own row's own wording through the same
__vpCountLine helper - which is why it arrives already translated (checked in Hindi and Gujarati: "2 लाइनों का टाइमिंग पढ़ा
नहीं जा सका.").

A file whose arrow is an en dash is not counted: round 5901 settled that a line with no "-->" is caption text, and this row
cannot tell a broken arrow from words without guessing. The guard asserts a clean file earns no such sentence, so the new
count cannot turn into noise.

Guard: tests/round12950-the-subtitle-file-card-names-the-lines-it-could-not-read.browser.cjs. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12950 --base "$BASE" \
  --message-file /tmp/msg12950 --title-file /tmp/title12950 --body-file /tmp/body12950 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12950.cjs scripts/land-12950.sh scripts/patch-12950.py \
    tests/round12950-the-subtitle-file-card-names-the-lines-it-could-not-read.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12950.py \
  --test tests/round12950-the-subtitle-file-card-names-the-lines-it-could-not-read.browser.cjs \
  --prep "node scripts/prep-12950.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
