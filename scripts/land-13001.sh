#!/bin/bash
# Round 13001 (w2) landing: re-apply onto the tip, regenerate the patch module with the repo's own mkpatch, then land with
# --prep so a moved base is re-applied once. No bundle changes, so nothing is relinked.
#
#   sh scripts/land-13001.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then the current directory
#
# The round's own proof is the guard that found the hole: tests/round9351-no-test-reads-index-html-directly.test.cjs, red on
# the base on the 13 names and green after.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
# 105 s: most lanes cap a single call at 115-120 s, and this must cover the lock wait, the gate, the commit and the merge.
export VP_CALL_BUDGET=105
export VP_LAND_REEXEC=1
export PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

node scripts/prep-13001.cjs "$REPO" || exit 1
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE"

printf '%s\n' 'Round 13001 (w2): the thirteen files that still read the page directly' > /tmp/msg13001
cp /tmp/msg13001 /tmp/title13001
cat > /tmp/body13001 <<'BODY'
tests/round9351 was red at the tip on 13 files. The rule is right - a test that reads index.html alone measures a page with no
script in it the moment the extraction lands - so the files moved. Nothing was added to the guard's ALLOWED list and its
pattern was not touched.

The shape, in three groups:

Ten files only wanted the list of scripts the page loads. Eight asked page.match(/src="app-[^"]*"/g) to find the bundle and
then read that bundle (12768, 12786, 12801, 12832, 12885, 12895, 12548, 11342-the-cap-is-a-step); two compared the tree's
bundles against the page's list (11606, 12537). tests/page-source.cjs already exports namedScripts() for exactly this - round
8998 added it "so a test that needs the file list does not read index.html itself" - and all ten ask it now.

One file reads the page's own inline script: 12794, the embedded chapter import, which lives in index.html and not in any
bundle. It reads page-source(), which returns index.html with the bundles inlined where the page loads them and the inline
script untouched, so the text it slices is the same text a browser assembles.

Two gate-shaped scripts take a DIR and run against another tree: scripts/check-raw-key-samples.cjs and
scripts/check-vp-identifiers.cjs. page-source.cjs gained an optional root, defaulting exactly as before, and both call it with
their DIR. The first had a second copy of the inlining written out inside it; that copy is gone, so the two readers cannot
drift.

The default is unchanged and that is measured: tests/round10380, an existing caller that passes no root, still answers "PASS
all 4351 sentences the page says answer in Hindi and Gujarati", and both scripts still pass with their own DIR.

Proof: the round's test is the guard that found the hole. Red on the base on the 13 names, green after ("PASS no test reads
index.html directly (8398 files checked, 10 deliberate exceptions)"). Every edited file was also run: 11606, 12537, 12548,
11342, 12794, 12786 and the two scripts all pass.

No bundle, index.html or manifest change. Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13001 --base "$BASE" --no-watch --contends \
  --message-file /tmp/msg13001 --title-file /tmp/title13001 --body-file /tmp/body13001 \
  --files tests/page-source.cjs \
    tests/round11342-the-cap-is-a-step.test.cjs \
    tests/round11606-every-bundle-is-named-by-the-page.test.cjs \
    tests/round12537-one-bundle-in-the-tree.cjs \
    tests/round12548-no-undo-writes-a-per-video-store-raw.test.cjs \
    tests/round12768-a-subtitle-file-with-nothing-in-it.browser.cjs \
    tests/round12786-the-download-result-sentences.browser.cjs \
    tests/round12794-the-embedded-chapters-are-claimed-after-they-land.test.cjs \
    tests/round12801-the-promise-and-the-minute.browser.cjs \
    tests/round12832-the-download-notification-title.browser.cjs \
    tests/round12885-the-alert-chip-says-whether-the-browser-will-deliver-it.browser.cjs \
    tests/round12895-the-playback-ended-chip-says-whether-the-browser-will-deliver-the-alert.browser.cjs \
    scripts/check-raw-key-samples.cjs scripts/check-vp-identifiers.cjs \
    docs/lane-notes/w2.md scripts/prep-13001.cjs scripts/land-13001.sh scripts/patch-13001.py \
  --patch scripts/patch-13001.py \
  --test tests/round9351-no-test-reads-index-html-directly.test.cjs \
  --prep "node scripts/prep-13001.cjs '$REPO'" --repo-dir "$REPO" 2>&1 | tee /tmp/land13001.log | tail -14
