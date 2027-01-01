#!/bin/bash
# Round 9956 landing: reset to the tip, prepare (classify + relink + mkpatch), then land with --prep so a moved base is
# re-applied once.
set -u
cd /downloads/vp
git fetch origin +refs/heads/main:refs/remotes/origin/main -q || exit 1
git reset --hard origin/main -q || exit 1
node scripts/prep-9956.cjs || exit 1
BASE=$(git rev-parse HEAD)
OLD=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)
NEW=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
echo "landing: base=$BASE old=$OLD new=$NEW"
printf '%s\n' 'Round 9956 (worker 14): vp-pics-prepared.v1 is classified - carried by the backup, named on the storage card, cleared by the reset' > /tmp/title9956
cp /tmp/title9956 /tmp/msg9956
python3 scripts/land.py --branch "${BRANCH:-w14-round-9956}" --base "$BASE" \
  --message-file /tmp/msg9956 --title-file /tmp/title9956 --body-file /tmp/w14-9956-section.md \
  --files index.html "$NEW" docs/lane-notes/w14.md scripts/patch-9956.py scripts/prep-9956.cjs scripts/land-9956.sh \
  --delete "$OLD" --patch scripts/patch-9956.py \
  --test tests/round8130-backup-lists-agree.test.cjs \
  --test tests/round8269-every-reset-setting-rides-the-backup.test.cjs \
  --test tests/round9195-every-store-the-reset-clears-has-a-name.test.cjs \
  --test tests/round9487-stores-classified.test.cjs \
  --prep "node scripts/prep-9956.cjs" --repo-dir . 2>&1 | tail -10
