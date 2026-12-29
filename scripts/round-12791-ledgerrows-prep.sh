#!/bin/sh
# Prep for the ledger rows round. Small on purpose: three rows and one removal, no note, no index.
set -e
cd "$(dirname "$0")/.."
git fetch origin main --quiet || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard "$BASE" >/dev/null
git ls-files --others --exclude-standard | while IFS= read -r f; do
  case "$f" in
    tests/PROBE-*) echo "prep: removing leftover $f" >&2; rm -f "$f" ;;
  esac
done
NUMF=/tmp/w19-number.txt
N=""
if [ -f "$NUMF" ]; then N=$(cat "$NUMF" 2>/dev/null || true); fi
if [ -n "$N" ] && git ls-remote --exit-code origin "refs/claims/$N" >/dev/null 2>&1; then
  echo "prep: reusing this lane's claim on $N" >&2
else
  rm -f "$NUMF"
  python3 scripts/land.py --number --lane w19 > /tmp/w19-claim.txt 2>&1 || true
  N=$(grep -E '^[0-9]+$' /tmp/w19-claim.txt | head -1)
  [ -n "$N" ] || { echo "prep: no number claimed - read /tmp/w19-claim.txt" >&2; exit 4; }
  printf '%s' "$N" > "$NUMF"
  echo "prep: claimed $N" >&2
fi
if [ -f scripts/round-12791-ledgerrows-apply.py ] && [ ! -f "scripts/round-$N-ledgerrows-apply.py" ]; then
  sed -i "s/12791/$N/g" scripts/round-12791-ledgerrows-apply.py
  mv scripts/round-12791-ledgerrows-apply.py "scripts/round-$N-ledgerrows-apply.py"
fi
if [ -f tests/round12791-the-ledger-rows-it-was-owed.test.cjs ] && [ ! -f "tests/round$N-the-ledger-rows-it-was-owed.test.cjs" ]; then
  sed -i "s/12791/$N/g" tests/round12791-the-ledger-rows-it-was-owed.test.cjs
  mv tests/round12791-the-ledger-rows-it-was-owed.test.cjs "tests/round$N-the-ledger-rows-it-was-owed.test.cjs"
fi
if [ -f "/tmp/msg-$N.txt" ] && [ -f "/tmp/title-$N.txt" ] && [ -f "/tmp/body-$N.txt" ]; then :; else
  SUBJ="Round $N (w19): the three ledger rows it was owed, and the phantom row that goes"
  printf '%s\n' "$SUBJ" > "/tmp/msg-$N.txt"
  printf '%s\n' "$SUBJ" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Data repair, no page change, and nothing else. Three rounds landed on 2026-12-19 with no row in rounds/NUMBERS.md - 10037, 12663
and 12672, all worker 8 - because their subjects carry the number without the word "Round", which the repair tool's pattern
requires, so the tool reported the ledger clean while the rows were missing. Each row carries the number, the lane, the day it
landed and the subject it actually landed under.

One row goes: 99103, a probe landing that was never a round, which no commit on main carries. A row for a landing that never
happened and a row that was lost look the same in a file and are not the same thing; the note section that explains it, the ten
landings that cannot have a row, and w14's account of 88888 as an alias for 12657 are coming in their own round.

Guarded: exactly one row per number, the lane the subject named, the day it landed, no row for 99103, and every other line still a
four-cell row with a number, a lane and a date.
BODY
fi
if [ -f scripts/round-12791-ledgerrows-prep.sh ] && [ ! -f "scripts/round-$N-ledgerrows-prep.sh" ]; then
  sed -i "s/12791/$N/g" scripts/round-12791-ledgerrows-prep.sh
  mv scripts/round-12791-ledgerrows-prep.sh "scripts/round-$N-ledgerrows-prep.sh"
fi
python3 "scripts/round-$N-ledgerrows-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-ledgerrows.py" "$BASE" rounds/NUMBERS.md "scripts/round-$N-ledgerrows-apply.py" "scripts/round-$N-ledgerrows-prep.sh" "tests/round$N-the-ledger-rows-it-was-owed.test.cjs" >/dev/null
# The ledger is rebuilt from origin/main by land.py before the gate, and a row the tree lost is restored from the tip unless
# the module declares it deleted. A row can only leave this file by declaration, so the module says which one.
printf '\nDELETED_ROWS = "99103"\n' >> "/tmp/module-$N-ledgerrows.py"
echo "base $BASE"
echo "files scripts/round-$N-ledgerrows-apply.py scripts/round-$N-ledgerrows-prep.sh tests/round$N-the-ledger-rows-it-was-owed.test.cjs rounds/NUMBERS.md"
echo "patch /tmp/module-$N-ledgerrows.py"
