#!/bin/bash
# Round 14357 (w22) landing: two downloader stores are per-device. Foreground, one call, Pages watched.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=1200 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
N=${LAND_NUMBER:-14357}
BASE=$(git rev-parse HEAD)
printf '%s\n' 'Round 14357 (w22): two downloader stores are per-device' > /tmp/msg$N
cp /tmp/msg$N /tmp/title$N
cat > /tmp/body$N <<'BODY'
Tooling round: two downloader stores are per-device, not settings. No user-facing change.

The sweep found tests/round8269-every-reset-setting-rides-the-backup.test.cjs red: four downloader stores were in the reset list
and neither exported in the backup nor exempted. Two of them are choices a backup should carry - the merge choice and the format
choice - and those belong to the downloader lane's app round. The other two are not settings at all: vp-dl-caps is a switch for
this device, and vp-dl-task.v1 is the download in flight. They are exempted here, with the reason, the same way vp-dl-url and
vp-breakwatch.v1 already are.

The guard stays red until the two choices are exported, and it should: this round narrows the red to exactly what is still wrong.
BODY
python3 scripts/land.py --tooling --guards-subset --lane w22 --branch w22/round-$N --base "$BASE" \
  --message-file /tmp/msg$N --title-file /tmp/title$N --body-file /tmp/body$N \
  --files tests/round8269-every-reset-setting-rides-the-backup.test.cjs \
    tests/round$N-the-exception-list-holds-up.test.cjs docs/lane-notes/w22.md docs/lane-notes.md \
    scripts/patch-$N.py scripts/prep-$N.py scripts/land-$N.sh \
  --patch scripts/patch-$N.py \
  --test tests/round8269-every-reset-setting-rides-the-backup.test.cjs \
  --prep "VP_NUM=$N python3 scripts/prep-$N.py" --repo-dir "$REPO" > /tmp/land$N.log 2>&1
