#!/bin/sh
# Prep for the seam-notes docs round. Claims its number when it acts, renames its own files, prints its plan every run.
set -e
cd "$(dirname "$0")/.."
git fetch origin main --quiet || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard "$BASE" >/dev/null
git ls-files --others --exclude-standard | while IFS= read -r f; do
  case "$f" in
    scripts/round-*-seamnotes2-apply.py|scripts/round-*-seamnotes2-prep.sh) continue ;;
    scripts/round-*|tests/round*|tests/12772ING-*|tests/PROBE-*) echo "prep: removing leftover $f" >&2; rm -f "$f" ;;
  esac
done
NUMF=/tmp/w19-number.txt
N=""
if [ -f "$NUMF" ]; then N=$(cat "$NUMF" 2>/dev/null || true); fi
if [ -n "$N" ] && git ls-remote --exit-code origin "refs/claims/$N" >/dev/null 2>&1; then
  echo "prep: reusing this lane's claim on $N" >&2
else
  python3 scripts/land.py --number --lane w19 > /tmp/w19-claim.txt 2>&1 || true
  N=$(grep -E '^[0-9]+$' /tmp/w19-claim.txt | head -1)
  [ -n "$N" ] || { echo "prep: no number claimed - read /tmp/w19-claim.txt" >&2; exit 4; }
  printf '%s' "$N" > "$NUMF"
  echo "prep: claimed $N" >&2
fi
if [ -f scripts/round-12772-seamnotes2-apply.py ] && [ ! -f "scripts/round-$N-seamnotes2-apply.py" ]; then
  sed -i "s/12772/$N/g" scripts/round-12772-seamnotes2-apply.py
  mv scripts/round-12772-seamnotes2-apply.py "scripts/round-$N-seamnotes2-apply.py"
fi
if [ -f "/tmp/msg-$N.txt" ] && [ -f "/tmp/title-$N.txt" ] && [ -f "/tmp/body-$N.txt" ]; then :; else
  SUBJ="Round $N (w19): a refusal that says what happened, and how to read a surface without guessing"
  printf '%s\n' "$SUBJ" > "/tmp/msg-$N.txt"
  printf '%s\n' "$SUBJ" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Docs only, no page change. Three things worth having on the page rather than in a thread.

The bin refuses honestly at a full Watch later: Restore leaves the list at 50, keeps the row in the bin, and says "Watch later is
full (50 videos)." in the toast and again on the row. Nothing silent, nothing claiming success - the shape every refusal here
should have.

Read a surface's selectors out of a test that already drives it instead of guessing at element ids. Twice in one night a guessed
id clicked the wrong card's Restore button, did nothing, and read as a silent no-op in the app; both times the right ids were
already in this lane's own 12531 guard. A false reading costs more than a missed one because it gets written down.

And two corrections: a docs round still needs a patch module (the first attempt at 12732 aborted for want of one), and 12732's
commit body says the round "took the lock first try" when in fact it declared nothing contended and never needed the lock.
BODY
fi
if [ -f scripts/round-12772-seamnotes2-prep.sh ] && [ ! -f "scripts/round-$N-seamnotes2-prep.sh" ]; then
  sed -i "s/12772/$N/g" scripts/round-12772-seamnotes2-prep.sh
  mv scripts/round-12772-seamnotes2-prep.sh "scripts/round-$N-seamnotes2-prep.sh"
fi
python3 "scripts/round-$N-seamnotes2-apply.py" || exit $?
echo "base $BASE"
python3 scripts/mkpatch.py "/tmp/module-$N-seamnotes2.py" "$BASE" docs/lane-notes/w19.md docs/lane-notes.md rounds/NUMBERS.md "scripts/round-$N-seamnotes2-apply.py" "scripts/round-$N-seamnotes2-prep.sh" >/dev/null
echo "files scripts/round-$N-seamnotes2-apply.py scripts/round-$N-seamnotes2-prep.sh docs/lane-notes/w19.md docs/lane-notes.md rounds/NUMBERS.md"
echo "patch /tmp/module-$N-seamnotes2.py"
