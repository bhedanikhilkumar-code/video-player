#!/bin/sh
# guard-spread.sh - run a spread of the repository's older guards and classify what comes back red.
#
# The point (main, from w17's measurement): a red guard at the tip is usually a STALE PIN - an old fixture, an
# old seed, a file the guard names that has since moved - and the repair for that is a test-only round, which
# merges in two or three minutes without racing the bundle rounds on index.html. A red that is really about the
# product is a bundle round. This script tells the two apart instead of leaving a lane to guess.
#
# Round 16787 (w5), from the first spread this tool ran: the eight oldest guards by git history were all fast unit
# tests and all eight were green, which says nothing about stale pins - those live in the browser guards, which
# boot the page and carry a fixture and a seed. --browser picks those, --unit picks the others, and --list prints
# the selection without running it so the choice itself can be checked.
#
# Usage
#   scripts/guard-spread.sh                 # 8 guards, the oldest by git history first
#   scripts/guard-spread.sh 12              # 12 guards
#   scripts/guard-spread.sh 40 --browser    # 40 browser guards - where the stale pins are
#   scripts/guard-spread.sh 8 --all         # ignore the "recently run" skip list, take the oldest overall
#   scripts/guard-spread.sh 8 --browser --list   # print what it would run, run nothing
#   scripts/guard-spread.sh 8 --lane w5      # record the guards under a lane, and skip what already ran
#   scripts/guard-spread.sh --reset          # forget the skip list
#
# Round 16801 (w5), from the second lane to use this tool: the skip list did not survive the call, so the next lane in
# the same window got the same guards again and spent a round on one that was already repaired. The list lives in the
# clone's git directory (so the tree stays clean) and records the lane that ran each guard.
#
# It never changes the tree, never runs a guard twice in one call, and prints one line per guard plus a summary
# at the end. Exit code is 0 even when guards are red - the reds are the output, not a failure of the script.
set -u

# Round 16861 (w4), from my own browser spread at 45220d8d0d: twelve browser guards came back red in 0 s, every one of them
# "Cannot find module 'playwright'". The guards were fine - the runner had no NODE_PATH, so playwright was not resolvable and the
# spread reported twelve false stale pins, and three lanes spent a window on that. The directories a landing resolves are tried
# here, and NODE_PATH is exported, so every guard this runs inherits them.
if [ -z "${NODE_PATH:-}" ]; then
  _np=""
  _cands="${VP_NODE_PATH:-}:/tmp/deps4/node_modules:$PWD/node_modules:/tmp/pw/node_modules:/downloads/pw/node_modules:${HOME:-/root}/node_modules"
  _old_ifs="$IFS"; IFS=:
  for d in $_cands; do
    [ -n "$d" ] || continue
    if [ -d "$d/playwright" ]; then _np="$_np:$d"; fi
  done
  IFS="$_old_ifs"
  if [ -n "$_np" ]; then NODE_PATH="${_np#:}"; export NODE_PATH; fi
fi
if [ -z "${NODE_PATH:-}" ]; then
  echo "guard-spread: no directory carrying playwright was found, so every browser guard will read as a stale pin - set NODE_PATH" >&2
fi

COUNT=8
MODE=""
LIST_ONLY=0
LANE="${VP_LANE:-}"
RESET=0
WANT_LANE=""
for arg in "$@"; do
  if [ -n "$WANT_LANE" ]; then LANE="$arg"; WANT_LANE=""; continue; fi
  case "$arg" in
    --all) MODE=all ;;
    --browser) MODE=browser ;;
    --unit) MODE=unit ;;
    --list) LIST_ONLY=1 ;;
    --reset) RESET=1 ;;
    --lane) WANT_LANE=1 ;;
    ''|*[!0-9]*) echo "guard-spread: ignoring unknown argument '$arg'" >&2 ;;
    *) COUNT="$arg" ;;
  esac
done

# Round 17024 (w5), from the w2 red list: a guard that stops because this box cannot supply what it needs - flask, a
# GitHub token, playwright, the API itself - is the environment and not the code, and the runner already reads those
# four sentences as a skip (scripts/ci-regressions.py, ENVIRONMENT_SKIPS). Without this class one spread counted
# fourteen of them as reds, and a lane spent its window reading guards that had nothing to say about the product.
environment_skip_reason() {
  if grep -q 'no GitHub token: VP_GITHUB_TOKEN and GITHUB_TOKEN are unset' "$1" 2>/dev/null; then echo 'no GitHub token on this box'; return 0; fi
  if grep -q 'playwright is not loadable' "$1" 2>/dev/null; then echo 'playwright is not installed here'; return 0; fi
  if grep -q 'flask is not loadable' "$1" 2>/dev/null; then echo 'flask is not installed here'; return 0; fi
  if grep -q 'the GitHub API could not be reached' "$1" 2>/dev/null; then echo 'the GitHub API could not be reached from here'; return 0; fi
  return 1
}

# Round 17027 (w5), from the w2 red list: a guard that boots the page can be named .test.cjs - five require the harness
# (14118, 14189, 14776, 8577 and one more) and eight more launch chromium themselves - so the name alone put a browser
# boot in the unit slice, where a spread spent minutes on it and a lane read a page failure as a unit pin. The class is
# read from the file: a guard that requires the harness or launches chromium is a browser guard whatever its name.
boots_browser() {
  grep -qE "require\([^)]*round538-harness\\.cjs|chromium\\.launch\(" "$1" 2>/dev/null
}

cd "$(dirname "$0")/.." || exit 2

if [ ! -d tests ]; then
  echo "guard-spread: no tests/ directory here - run it from the repository root" >&2
  exit 2
fi

case "$MODE" in
  browser) PATTERN='tests/*.browser.cjs' ;;
  unit) PATTERN='tests/*.test.cjs' ;;
  *) PATTERN='tests/*.test.cjs' ;;
esac

LIST=$(mktemp)
OUT=$(mktemp)
trap 'rm -f "$LIST" "$OUT"' EXIT

GITDIR=$(git rev-parse --git-dir 2>/dev/null || echo .)
case "$GITDIR" in /*) ;; *) GITDIR="$PWD/$GITDIR" ;; esac
STATE="${GUARD_SPREAD_STATE:-$GITDIR/guard-spread-state.tsv}"
if [ "$RESET" -eq 1 ]; then
  rm -f "$STATE"
  echo "guard-spread: the skip list is cleared ($STATE)"
  exit 0
fi
[ -f "$STATE" ] || : > "$STATE"

# The oldest guards by the commit that last touched them: the ones most likely to carry a stale pin. The ordered
# list is built from both names and then split by what each guard does, so a .test.cjs that boots the page lands in
# the browser slice and never in the unit one (round 17027).
ALL=$(mktemp)
trap 'rm -f "$LIST" "$OUT" "$ALL"' EXIT
git log --format='%ct %H' --name-only -- 'tests/*.browser.cjs' 'tests/*.test.cjs' 2>/dev/null \
  | awk '/^[0-9]+ / {ts=$1; next} /^tests\/.*\.(browser|test)\.cjs$/ {print ts, $0}' \
  | sort -k1,1n \
  | awk '!seen[$2]++ {print $2}' > "$ALL"
WANT=unit
[ "$MODE" = browser ] && WANT=browser
: > "$LIST"
while IFS= read -r guard; do
  [ -z "$guard" ] && continue
  if boots_browser "$guard"; then class=browser; else class=unit; fi
  [ "$class" = "$WANT" ] || continue
  echo "$guard" >> "$LIST"
  [ "$(wc -l < "$LIST")" -ge "$COUNT" ] && break
done < "$ALL"

if [ ! -s "$LIST" ]; then
  echo "guard-spread: git could not list the guard files; falling back to directory order"
  ls $PATTERN 2>/dev/null | head -n "$COUNT" > "$LIST"
fi

if [ "$MODE" != "all" ] && [ -s "$STATE" ]; then
  SKIPPED=0
  : > "$LIST.keep"
  while IFS= read -r guard; do
    [ -z "$guard" ] && continue
    if grep -qF "$guard	" "$STATE" 2>/dev/null; then
      SKIPPED=$((SKIPPED + 1))
    else
      echo "$guard" >> "$LIST.keep"
    fi
  done < "$LIST"
  mv "$LIST.keep" "$LIST"
  if [ "$SKIPPED" -gt 0 ]; then
    echo "guard-spread: skipped $SKIPPED guard(s) that already ran in this clone - --all runs them again"
    echo
  fi
fi

if [ "$LIST_ONLY" -eq 1 ]; then
  echo "guard-spread: would run $(wc -l < "$LIST" | tr -d ' ') guard(s) matching $PATTERN at $(git rev-parse --short HEAD 2>/dev/null || echo 'this tree')"
  cat "$LIST"
  exit 0
fi

TOTAL=$(wc -l < "$LIST" | tr -d ' ')
echo "guard-spread: running $TOTAL guard(s) at $(git rev-parse --short HEAD 2>/dev/null || echo 'this tree')"
echo

PASS=0; FAIL=0; STALE=0; REAL=0; ENVS=0
: > "$OUT"
while IFS= read -r guard; do
  [ -z "$guard" ] && continue
  printf '%s\t%s\t%s\n' "$guard" "${LANE:-unknown}" "$(date +%s)" >> "$STATE"
  started=$(date +%s)
  if node "$guard" > "$OUT" 2>&1; then
    took=$(( $(date +%s) - started ))
    printf 'PASS  %-58s %3ss\n' "$guard" "$took"
    PASS=$((PASS + 1))
    continue
  fi
  took=$(( $(date +%s) - started ))
  if env_reason=$(environment_skip_reason "$OUT"); then
    printf 'SKIP  %-58s %3ss  %s\n' "$guard" "$took" "$env_reason"
    ENVS=$((ENVS + 1))
    continue
  fi
  # A stale pin names something that is no longer there, or a fixture that moved: the failure text says so.
  if grep -qiE "cannot find module|no such file|ENOENT|not found|fixture|seed" "$OUT"; then
    verdict="STALE PIN"
    STALE=$((STALE + 1))
  else
    verdict="CHECK PRODUCT"
    REAL=$((REAL + 1))
  fi
  FAIL=$((FAIL + 1))
  printf 'RED   %-58s %3ss  %s\n' "$guard" "$took" "$verdict"
  grep -m1 -E "AssertionError|Error:|expected|Cannot find" "$OUT" | cut -c1-150 | sed 's/^/        /'
done < "$LIST"

echo
echo "guard-spread: $PASS passed, $FAIL red ($STALE stale pin(s) -> test-only repair, $REAL to check against the product)"
if [ "$ENVS" -gt 0 ]; then
  echo "  $ENVS environment skip(s): this box cannot supply what those guards need, so they said nothing about the product"
fi
if [ "$STALE" -gt 0 ]; then
  echo "  a stale-pin repair is tests/ only: fix the fixture or the seed, land it, and it merges without racing the bundles"
fi
if [ "$MODE" != "browser" ] && [ "$PASS" -eq "$TOTAL" ] && [ "$TOTAL" -gt 0 ]; then
  echo "  every guard here passed, and the stale pins live in the browser guards: run this with --browser"
fi
exit 0
