#!/bin/bash
# Round 9954 landing: re-apply onto the tip, relink, write the patch module with the repo's own mkpatch (so the gate can
# attribute the removed lines), then land with --prep so a moved base is re-applied once.
set -u
cd /downloads/vp
git fetch origin +refs/heads/main:refs/remotes/origin/main -q || exit 1
git reset --hard origin/main -q || exit 1
node scripts/prep-9954.cjs || exit 1
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
BASE=$(git rev-parse HEAD)
echo "landing: base=$BASE old=$OLD new=$NEW"
python3 scripts/mkpatch.py scripts/patch-9954.py "$BASE" index.html sw.js "$NEW" docs/lane-notes/w14.md "$OLD" || exit 1
grep -c '^BASEFILE_\|^WHOLEFILE_' scripts/patch-9954.py
printf '%s\n' 'Round 9954 (worker 14): prepared pictures outrank the browsing cache' > /tmp/title9954
cp /tmp/title9954 /tmp/msg9954
python3 scripts/land.py --branch "${BRANCH:-w14-round-9954}" --base "$BASE" \
  --message-file /tmp/msg9954 --title-file /tmp/title9954 --body-file /tmp/w14-9954-section.md \
  --files index.html "$NEW" sw.js docs/lane-notes/w14.md scripts/patch-9954.py scripts/prep-9954.cjs scripts/land-9954.sh \
    tests/round9954-the-prepared-pictures-outrank-the-browsing-cache.browser.cjs \
  --delete "$OLD" --patch scripts/patch-9954.py \
  --test tests/round9954-the-prepared-pictures-outrank-the-browsing-cache.browser.cjs \
  --prep "node scripts/prep-9954.cjs" --repo-dir . 2>&1 | tail -12
