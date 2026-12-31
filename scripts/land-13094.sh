#!/bin/bash
# Round 13094 (w2, desk) landing: the shortcut sheet's guard measures the sheet, not a typed copy of it.
# Output to a file, never through tee. Budget 300: this round's own test is a browser guard (~35 s on an idle box) and the gate
# measured 100 s on a loaded one, so a budget that cannot fit both is a landing with no verification.
#
# Nothing is deleted by this round. The delete field is printed with nothing after it on purpose: land.py reads a bare "delete"
# as "deletes nothing", and a placeholder such as "none" is taken for a path.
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

TESTFILE=tests/round9736-the-shortcut-sheet-rows-match-the-player.browser.cjs
MSG='Round 13094 (w2, desk): the shortcut sheet guard measures the sheet, not a typed copy of it'

# 1. the prep. Its printed plan is what this landing uses; the fields below are read back out of it.
node scripts/prep-13094.cjs "$REPO" > /tmp/prep13094.log 2>&1 || { tail -20 /tmp/prep13094.log; exit 1; }
BASE=$(git rev-parse HEAD)
PLAN_BASE=$(grep -m1 '^base ' /tmp/prep13094.log | awk '{print $2}')
PLAN_FILES=$(grep -m1 '^files ' /tmp/prep13094.log | cut -d' ' -f2-)
PLAN_DEL=$(grep -m1 '^delete ' /tmp/prep13094.log | cut -d' ' -f2-)
PLAN_PATCH=$(grep -m1 '^patch ' /tmp/prep13094.log | awk '{print $2}')

# 2. the five fields, printed so the lane can read them without opening this file.
echo "field base:    ${PLAN_BASE:-none} (tree is $BASE)"
echo "field files:   ${PLAN_FILES:-none}"
echo "field delete:  ${PLAN_DEL:-nothing}"
echo "field test:    $TESTFILE"
echo "field message: $MSG"
echo "field patch:   ${PLAN_PATCH:-none}"

# 3. refusals: the plan has to be this round's, on this base, and it must delete nothing.
for want in "$TESTFILE" docs/lane-notes/w2.md scripts/land-13094.sh scripts/patch-13094.py; do
  case " $PLAN_FILES " in
    *" $want "*) ;;
    *) echo "refusing: the prep's plan does not carry $want (plan: ${PLAN_FILES:-none})"; exit 1 ;;
  esac
done
if [ -n "${PLAN_DEL:-}" ]; then
  echo "refusing: the prep plans to delete '${PLAN_DEL}' but this round deletes nothing"; exit 1
fi
if [ "${PLAN_BASE:-}" != "$BASE" ]; then
  echo "refusing: the prep planned on ${PLAN_BASE:-none} but the tree is at $BASE"; exit 1
fi
if [ "${PLAN_PATCH:-}" != "scripts/patch-13094.py" ]; then
  echo "refusing: the prep named '${PLAN_PATCH:-none}' as the patch module"; exit 1
fi
if [ ! -f scripts/patch-13094.py ]; then
  echo "refusing: scripts/patch-13094.py is not in the tree after the prep"; exit 1
fi

# 4. whole-file claim check (the trap 13091 hit): a module that carries a copy of a file taken at prep time is claiming nobody
# else changed it. This landing's prep regenerates the module on every run, so the snapshot is taken inside the window; this
# check is the belt to that braces - if any file in the plan differs between this tree's base and origin/main, someone else
# changed it after the base and the landing stops instead of reverting them.
MAINREF=refs/remotes/origin/main
if git rev-parse --verify -q "$MAINREF" >/dev/null; then
  echo "base vs origin/main: $BASE vs $(git rev-parse "$MAINREF")"
  for f in $PLAN_FILES; do
    here=$(git rev-parse -q --verify "$BASE:$f" 2>/dev/null || echo absent)
    there=$(git rev-parse -q --verify "$MAINREF:$f" 2>/dev/null || echo absent)
    if [ "$here" != "$there" ]; then
      echo "note: $f is $here at this tree's base and $there on origin/main - someone else changed it after the base."
      echo "note: that is not a refusal, because --prep makes land.py re-run this prep on the base the lock holds, and the prep"
      echo "note: regenerates scripts/patch-13094.py there - so the snapshot is re-taken inside the window, which is the fix for 13091."
      MOVED="$f ${MOVED:-}"
    fi
  done
  if [ -n "${MOVED:-}" ]; then echo "whole-file claim: re-taken by the prep on the landing base for:$MOVED"
  else echo "whole-file claim: every file in the plan is unchanged on origin/main since the base"; fi
else
  echo "origin/main not fetched in this tree - the whole-file claim check is NOT VERIFIED; fetch before landing"
fi

printf '%s\n' "$MSG" > /tmp/msg13094
cp /tmp/msg13094 /tmp/title13094
cat > /tmp/body13094 <<'BODY'
Desk round: a guard repair, no app change and no user-facing change.

tests/round9736-the-shortcut-sheet-rows-match-the-player.browser.cjs measured the shortcut sheet's numeric promises - "back /
forward 10 seconds", "back / forward 30 seconds", "back / forward 1 minute", "by your seek step", "0% - 90% of the video" - and it
was red on main for two reasons, both about how it measured rather than about the app.

First, it typed the rows into the file. A row could be reworded and the guard would still assert a sentence nobody could find on
the page. The rows are now read off the page by id, the seconds come out of the row's own words, and the keys the row names are the
keys pressed. A reworded row that keeps its promise passes; a row that promises 30 while the key moves 20 fails, and the message
quotes the row as it reads at run time. Nothing in it asserts a sentence.

Second, it put the player at a time with a single infoDelivery posted by hand. One delivery does not pin the app's clock - between
deliveries the app moves its own time forward - so every seek it measured carried whatever time the app happened to have and the
guard read its own setup: "[ moves -30s from 300" with a target of 0. Round 13051 added __fakeHold to the fake for exactly this;
the guard holds the time for each measurement and releases it after.

Measured on the base with the repair (fake player held at 300 of 600): [ -29.5s, ] +30.5s, j -10s, l +10s, PageUp -60s,
PageDown +60s, Left -30s, Right +30s; 0/5/9 land at 0s/300s/540s. Every promise the sheet makes holds today, and the guard now
says so with numbers instead of with a typed copy of the words. The one-second slack in the assertions is the fake's hold beat
(120 ms) and the app's own time moving between beats; it is not slack for a wrong amount.

Negative control, run and not committed: with #sc53's text changed in the page to "back / forward 20 seconds", the guard fails on
'[ moves -20s from 300, as #sc53 promises, and the row reads "[ / ]: back / forward 20 seconds" (got -29.5, wanted -20)'.

One file changes: the guard. No bundle, no index.html, nothing deleted. Lane note: docs/lane-notes/w2.md.

Not fixed here, and worth its own round: fake.clear() empties window.__cmds but fake.commands() prefers the copy the fake keeps in
localStorage.__vpFakeCmds, so a cleared log still reports everything the run ever sent. This guard takes the slice each gesture
added instead. Every guard that clears and then counts commands is measuring a cumulative log.
BODY

python3 scripts/land.py --lane w2 --branch w2/round-13094 --base "$BASE" --with-load --no-watch --contends \
  --message-file /tmp/msg13094 --title-file /tmp/title13094 --body-file /tmp/body13094 \
  --files "$TESTFILE" docs/lane-notes/w2.md scripts/land-13094.sh scripts/patch-13094.py \
  --patch scripts/patch-13094.py \
  --test "$TESTFILE" \
  --prep "node scripts/prep-13094.cjs '$REPO'" --repo-dir "$REPO" > /tmp/land13094.log 2>&1
STATUS=$?
tail -16 /tmp/land13094.log
GATEOK=$(grep -c '^land: gate OK' /tmp/land13094.log 2>/dev/null || true)
TESTRAN=$(grep -c 'test file(s) ran:' /tmp/land13094.log 2>/dev/null || true)
if [ "${GATEOK:-0}" -lt 1 ] || [ "${TESTRAN:-0}" -lt 1 ]; then
  echo "NOT VERIFIED: the gate and the round test did not both run (gate OK lines: ${GATEOK:-0}, test summaries: ${TESTRAN:-0})."
  echo "Read /tmp/land13094.log before you report this round as landed and verified."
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
