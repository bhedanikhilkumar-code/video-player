#!/bin/bash
# Round 12944 (w11) landing: re-apply onto the tip, relink, regenerate the patch module with the repo's own mkpatch.
#
#   sh scripts/land-12944.sh [REPO_DIR]        REPO_DIR defaults to $VP_REPO, then /downloads/vp
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}

node scripts/prep-12944.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 12944 (w11): lyrics longer than the limit are kept, not silently cut' > /tmp/msg12944
cp /tmp/msg12944 /tmp/title12944
cat > /tmp/body12944 <<'BODY'
Round 12944 (w11): lyrics longer than the limit are kept, not silently cut.

The twin of round 12942, in the card next door, found the same way: by driving the card and reading its counter and its saved
line against the store. The lyrics box holds 4000 characters (its own maxlength), so a person cannot type past the limit; a
longer lyric can still reach the box from a store written before the limit existed. The box showed it in full and the counter
said "4501 / 4000", but every save cut it to 4000 - one more keystroke silently dropped 501 characters under a "Lyrics saved"
line. Measured on the base: 4500 characters, one character typed, the store holding 4000.

The box is the limit now; what it holds is what is saved. The guard drives the long lyric and an ordinary short one, so the
repair cannot be "save everything always" at the cost of the normal case.

Where this family stops, written into the lane note: the other .slice(0, 600) and .slice(0, 4000) sites are inbound clamps - a
backup restore, a chapter import, a note arriving from another device - and those are policy, not this defect: they cut data
that arrives and nothing on screen claims otherwise. The defect is a save of what the box shows that cuts it while saying it
was saved. Two of those existed and both are gone.

Guard: tests/round12944-lyrics-longer-than-the-limit-are-kept.browser.cjs. Red on the base on the edited long lyric (4000 in
the store where 4501 were on screen), green with the repair. Lane note: docs/lane-notes/w11.md.
BODY
python3 scripts/land.py --lane w11 --branch w11/round-12944 --base "$BASE" \
  --message-file /tmp/msg12944 --title-file /tmp/title12944 --body-file /tmp/body12944 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12944.cjs scripts/land-12944.sh scripts/patch-12944.py \
    tests/round12944-lyrics-longer-than-the-limit-are-kept.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12944.py \
  --test tests/round12944-lyrics-longer-than-the-limit-are-kept.browser.cjs \
  --prep "node scripts/prep-12944.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load 2>&1 | tail -14
