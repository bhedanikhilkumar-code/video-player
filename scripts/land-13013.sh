#!/bin/bash
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}
node scripts/prep-13013.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
python3 scripts/land.py --lane w11 --branch w11/round-13013 --base "$BASE" \
  --message-file /tmp/msg13013 --title-file /tmp/title13013 --body-file /tmp/body13013 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-13013.cjs scripts/land-13013.sh scripts/patch-13013.py \
    tests/round13013-the-transcript-card-keeps-a-refusal-out-of-its-skip-count.browser.cjs \
  --delete "$OLD" --patch scripts/patch-13013.py \
  --test tests/round13013-the-transcript-card-keeps-a-refusal-out-of-its-skip-count.browser.cjs \
  --prep "node scripts/prep-13013.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load --contends 2>&1 | tail -8
