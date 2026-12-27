#!/bin/bash
# Round 14183 (w15) landing: ONE detached call, polled in the calling turn. The prep runs first so the plan's bundle name is
# the one this landing actually prepared, then land.py is called with --no-prep on that same tree.
set -u
REPO=/downloads/vp
cd "$REPO" || exit 1
PREP_OUT=$(python3 scripts/prep-14183.py "$REPO") || { echo "PREP FAILED"; echo "$PREP_OUT"; exit 1; }
BASE=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^base //p' | tail -1)
FILES=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^files //p' | tail -1)
DEL=$(printf '%s\n' "$PREP_OUT" | sed -n 's/^delete //p' | tail -1)
NEW=$(printf '%s\n' "$FILES" | tr ' ' '\n' | grep -E '^app-1\.[0-9a-f]{10}\.js$' | head -1)
echo "base=$BASE new=$NEW delete=$DEL"
[ -n "$BASE" ] && [ -n "$NEW" ] || { echo "PREP OUTPUT UNREADABLE"; exit 1; }
python3 - "$NEW" <<'PY'
import json, sys
b = sys.argv[1]
plan = [
 {"message_file": "/downloads/vp/.w15-msg-14183-1.txt", "files": ["index.html", b, "scripts/bundles.manifest"]},
 {"message_file": "/downloads/vp/.w15-msg-14183-2.txt", "files": ["tests/round14183-open-does-not-repaint-the-library.browser.cjs"]},
 {"message_file": "/downloads/vp/.w15-msg-14183-3.txt", "files": ["docs/lane-notes/w15.md", "docs/lane-notes.md", "scripts/prep-14183.py", "scripts/patch-14183.py", "scripts/land-14183.sh", "package.json"]},
]
json.dump(plan, open('/tmp/plan-14183-live.json','w'), indent=1)
print('plan written for ' + b)
PY
GUARD=tests/round14183-open-does-not-repaint-the-library.browser.cjs
VP_CALL_BUDGET=1200 setsid python3 scripts/land.py \
  --lane w15 --branch w15/round-14183 --base "$BASE" --no-prep \
  --message-file .w15-msg-14183-1.txt --title-file .w15-title-14183.txt --body-file .w15-body-14183.txt \
  --files $(printf "%s" "$FILES" | tr ' ' '\n' | grep -v "^rounds/NUMBERS.md$" | tr '\n' ' ') \
  --delete "$DEL" --patch scripts/patch-14183.py --test "$GUARD" \
  --commits /tmp/plan-14183-live.json \
  --repo-dir "$REPO" \
  > /tmp/w15-land-14183b.out 2>&1 < /dev/null &
echo "launched pid $! - log /tmp/w15-land-14183b.out"
