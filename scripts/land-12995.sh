#!/bin/bash
set -u
REPO=${1:-${VP_REPO:-/downloads/vp}}
cd "$REPO" || exit 1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export VP_NODE_PATH=${VP_NODE_PATH:-/tmp/vp-test-tools/node_modules}
node scripts/prep-12995.cjs "$REPO" || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
python3 scripts/land.py --lane w11 --branch w11/round-12995 --base "$BASE" \
  --message-file /tmp/msg12995 --title-file /tmp/title12995 --body-file /tmp/body12995 \
  --files index.html "$NEW" scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md rounds/NUMBERS.md \
    scripts/prep-12995.cjs scripts/land-12995.sh scripts/patch-12995.py \
    tests/round12995-the-typed-timing-names-the-counts.browser.cjs \
  --delete "$OLD" --patch scripts/patch-12995.py \
  --test tests/round12995-the-typed-timing-names-the-counts.browser.cjs \
  --prep "node scripts/prep-12995.cjs '$REPO'" --repo-dir "$REPO" --no-guards --no-watch --with-load --contends 2>&1 | tail -8
