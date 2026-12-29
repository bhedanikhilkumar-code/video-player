#!/bin/bash
# Round 13130 (w2) landing: the night cap starts when the card says it does.
# Output to a file, never through tee. Budget 300: this round's own test is a browser guard (~21 s idle, it drives the page clock)
# and the gate measured 100 s on a loaded box, so a budget that cannot fit both is a landing with no verification.
set -u
REPO=${1:-${VP_REPO:-$PWD}}
cd "$REPO" || exit 1
export VP_CALL_BUDGET=300 VP_LAND_REEXEC=1 PYTHONDONTWRITEBYTECODE=1
export GIT_AUTHOR_NAME=bhedanikhilkumar-code
export GIT_AUTHOR_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com
export GIT_COMMITTER_NAME=bhedanikhilkumar-code
export GIT_COMMITTER_EMAIL=226649017+bhedanikhilkumar-code@users.noreply.github.com

if [ -z "${VP_NODE_PATH:-}" ]; then
  for d in "$REPO/node_modules" "$HOME/node_modules" /tmp/pw/node_modules /downloads/pw/node_modules /tmp/*/node_modules; do
    if [ -d "$d/playwright" ]; then export VP_NODE_PATH="$d"; break; fi
  done
fi
echo "node modules: ${VP_NODE_PATH:-none found, land.py will search its own list}"

TESTFILE=tests/round13130-the-night-cap-starts-when-it-says.browser.cjs
MSG='Round 13130 (w2): the night cap starts when the card says it does'

# 1. the prep. Its printed plan is what this landing uses; the fields below are read back out of it.
node scripts/prep-13130.cjs "$REPO" > /tmp/prep13130.log 2>&1 || { tail -20 /tmp/prep13130.log; exit 1; }
BASE=$(git rev-parse HEAD)
PLAN_BASE=$(grep -m1 '^base ' /tmp/prep13130.log | awk '{print $2}')
PLAN_FILES=$(grep -m1 '^files ' /tmp/prep13130.log | cut -d' ' -f2-)
PLAN_DEL=$(grep -m1 '^delete ' /tmp/prep13130.log | cut -d' ' -f2-)
PLAN_PATCH=$(grep -m1 '^patch ' /tmp/prep13130.log | awk '{print $2}')
NEW1=$(grep -o 'app-1\.[0-9a-f]*\.js' index.html | head -1)
OLD1=$(git show HEAD:index.html | grep -o 'app-1\.[0-9a-f]*\.js' | head -1)

# 2. the five fields, printed so the lane can read them without opening this file.
echo "field base:    ${PLAN_BASE:-none} (tree is $BASE)"
echo "field files:   ${PLAN_FILES:-none}"
echo "field delete:  ${PLAN_DEL:-nothing} (HEAD names ${OLD1:-none}, the tree names ${NEW1:-none})"
echo "field test:    $TESTFILE"
echo "field message: $MSG"
echo "field patch:   ${PLAN_PATCH:-none}"

# 3. refusals: the plan has to be this round's, on this base, and its delete target has to be the bundle the base names.
for want in "$TESTFILE" docs/lane-notes/w2.md scripts/land-13130.sh scripts/patch-13130.py index.html scripts/bundles.manifest; do
  case " $PLAN_FILES " in
    *" $want "*) ;;
    *) echo "refusing: the prep's plan does not carry $want (plan: ${PLAN_FILES:-none})"; exit 1 ;;
  esac
done
case " $PLAN_FILES " in
  *" $NEW1 "*) ;;
  *) echo "refusing: the plan does not carry the relinked bundle $NEW1 (plan: ${PLAN_FILES:-none})"; exit 1 ;;
esac
if [ "${PLAN_DEL:-}" != "$OLD1" ]; then
  echo "refusing: the prep plans to delete '${PLAN_DEL:-}' but HEAD names $OLD1"; exit 1
fi
if [ "${PLAN_BASE:-}" != "$BASE" ]; then
  echo "refusing: the prep planned on ${PLAN_BASE:-none} but the tree is at $BASE"; exit 1
fi
if [ "${PLAN_PATCH:-}" != "scripts/patch-13130.py" ] || [ ! -f scripts/patch-13130.py ]; then
  echo "refusing: the patch module is '${PLAN_PATCH:-none}' and must exist as scripts/patch-13130.py"; exit 1
fi

# 4. whole-file claim check (the trap 13091 hit): a module that carries a copy of a file taken at prep time claims nobody else
# changed it. This prep runs mkpatch on every invocation, and --prep makes land.py re-run it on the base the lock holds, so the
# snapshot is taken inside the window; this prints whether main has moved under the plan, which is the case --prep exists for.
MAINREF=refs/remotes/origin/main
if git rev-parse --verify -q "$MAINREF" >/dev/null; then
  echo "base vs origin/main: $BASE vs $(git rev-parse "$MAINREF")"
  for f in $PLAN_FILES; do
    here=$(git rev-parse -q --verify "$BASE:$f" 2>/dev/null || echo absent)
    there=$(git rev-parse -q --verify "$MAINREF:$f" 2>/dev/null || echo absent)
    if [ "$here" != "$there" ]; then
      echo "note: $f is $here at this tree's base and $there on origin/main - someone changed it after the base."
      echo "note: not a refusal, because --prep re-runs this prep on the base the lock holds and mkpatch re-takes the snapshot there."
      MOVED="$f ${MOVED:-}"
    fi
  done
  if [ -n "${MOVED:-}" ]; then echo "whole-file claim: re-taken by the prep on the landing base for:$MOVED"
  else echo "whole-file claim: every file in the plan is unchanged on origin/main since the base"; fi
else
  echo "origin/main not fetched in this tree - the whole-file claim check is NOT VERIFIED; fetch before landing"
fi

printf '%s\n' "$MSG" > /tmp/msg13130
cp /tmp/msg13130 /tmp/title13130
cat > /tmp/body13130 <<'BODY'
Desk round, and user-facing: the night volume cap started up to half a minute late.

The night volume card says "between 10 pm and 7 am the sound is capped at the level picked here", and the toast that announces it
says "volume capped at {n}% until 7 am". It is a clock boundary, so the cap has to take effect at ten o'clock. It took effect at
the next look: the app checked with setInterval(nightTick, 30000), so between 22:00:00 and the next tick the player was still being
sent the daytime level while the card would have said the cap was on.

Measured on the tip with the page clock driven: at 21:59:45 the player is sent 90; at 22:00:05, fifteen seconds into the cap, it
has still only been sent 90; the capped 40 arrives at the next half-minute look. That is up to thirty seconds of sound at the level
the app says it has already capped, at the hour a person is most likely to be falling asleep next to it.

The fix keeps the half-minute look and adds the boundary: the loop waits for the sooner of 30 s and the next 22:00 or 07:00, so the
cap starts within a fraction of a second of ten. Nothing else about the cap changes - the level the person chose is still only
capped in what the player is sent, never rewritten, and the morning lift is the same transition.

Guard: tests/round13130-the-night-cap-starts-when-it-says.browser.cjs - pins the page clock at 21:59:45, asserts the player has the
daytime level and no cap is named, advances twenty seconds, and requires the capped level to have been sent and the label to name
the night cap. Red on the base ("the player is asked for the capped level by 22:00:05, not at the next half-minute tick ([90])"),
green with the fix. The three guards that already cover the night cap stay green on the fixed tree - round10703 (lifts at seven),
round12718 (limits only the sound), round8804 (does not move the slider) - as does round8818.

One bundle changes (app-1), relinked; index.html and scripts/bundles.manifest follow. Lane note: docs/lane-notes/w2.md.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13130 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13130 --title-file /tmp/title13130 --body-file /tmp/body13130 \
  --files index.html "$NEW1" scripts/bundles.manifest docs/lane-notes/w2.md scripts/land-13130.sh scripts/patch-13130.py \
    "$TESTFILE" \
  --delete "$OLD1" --patch scripts/patch-13130.py \
  --test "$TESTFILE" \
  --prep "node scripts/prep-13130.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13130.log 2>&1
STATUS=$?
tail -16 /tmp/land13130.log
GATEOK=$(grep -c '^land: gate OK' /tmp/land13130.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land13130.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land13130.log before you report this round as landed and verified."
  STATUS=2
fi
echo "land.py exit: $STATUS"
LOCK=$(git ls-remote origin refs/locks/land 2>/dev/null | cut -f1)
if [ -n "${LOCK:-}" ]; then
  echo "lock still held: $LOCK"
  git fetch -q origin "$LOCK" 2>/dev/null && git cat-file -p "$LOCK" 2>/dev/null | head -5
else
  echo "no landing lock held"
fi
exit $STATUS
