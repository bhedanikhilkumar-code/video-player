#!/bin/sh
# Round N (w21) prep: fix the two ways a stack disagrees with itself, and write a guard for each.
set -eu
N="${VP_ROUND_NUMBER:?VP_ROUND_NUMBER is the round number this prep is building}"
python3 /tmp/patch-land.py scripts/land.py
sh /tmp/write-guards.sh "$N"
[ "$0" = "scripts/prep-$N.sh" ] || cp "$0" "scripts/prep-$N.sh"
UNION="scripts/land.py tests/round$N-a-stack-numbers-each-round-by-its-own-title.test.cjs tests/round$N-a-stack-pull-request-title-fits-githubs-limit.test.cjs scripts/prep-$N.sh rounds/NUMBERS.md"
python3 scripts/mkpatch.py "scripts/patch-$N.py" "$(git rev-parse HEAD)" $UNION > /dev/null
printf 'base %s\n' "$(git rev-parse HEAD)"
printf 'files %s\n' "$UNION scripts/patch-$N.py"
printf 'delete\n'
printf 'patch %s\n' "scripts/patch-$N.py"
