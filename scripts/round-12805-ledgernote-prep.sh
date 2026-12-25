#!/bin/sh
# Prep for the ledger-note round. Docs only: the lane note and its index, no ledger row, no page file.
set -e
cd "$(dirname "$0")/.."
git fetch origin main --quiet || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard "$BASE" >/dev/null
git ls-files --others --exclude-standard | while IFS= read -r f; do
  case "$f" in tests/PROBE-*) echo "prep: removing leftover $f" >&2; rm -f "$f" ;; esac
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
if [ -f scripts/round-12805-ledgernote-apply.py ] && [ ! -f "scripts/round-$N-ledgernote-apply.py" ]; then
  sed -i "s/12805/$N/g" scripts/round-12805-ledgernote-apply.py
  mv scripts/round-12805-ledgernote-apply.py "scripts/round-$N-ledgernote-apply.py"
fi
if [ -f "/tmp/msg-$N.txt" ] && [ -f "/tmp/title-$N.txt" ] && [ -f "/tmp/body-$N.txt" ]; then :; else
  SUBJ="Round $N (w19): the ledger's holes written down - ten landings with no number, and 88888 explained"
  printf '%s\n' "$SUBJ" > "/tmp/msg-$N.txt"
  printf '%s\n' "$SUBJ" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Docs only, no page file and no ledger row. Round 12791 wrote the three rows the ledger was owed and removed 99103; this records the
two things that could not be repaired by writing rows.

Ten landings since 2026-12-17 cannot have a row: none carries a number anywhere, and a row for any of them would have to invent
one. They are listed by sha and subject, with the reason, and with the note that two of them are templated subjects that never
substituted and that 12755's refusal is what stops that recurring.

The row numbered 88888 is explained as an alias for 12657 rather than a round, in w14's words: a stand-in number a dry run wrote
into the message files, with the full account in that lane's own note. It is in this one because the round that carried the
explanation was dropped.
BODY
fi
if [ -f scripts/round-12805-ledgernote-prep.sh ] && [ ! -f "scripts/round-$N-ledgernote-prep.sh" ]; then
  sed -i "s/12805/$N/g" scripts/round-12805-ledgernote-prep.sh
  mv scripts/round-12805-ledgernote-prep.sh "scripts/round-$N-ledgernote-prep.sh"
fi
python3 "scripts/round-$N-ledgernote-apply.py" || exit $?
python3 scripts/mkpatch.py "/tmp/module-$N-ledgernote.py" "$BASE" docs/lane-notes/w19.md docs/lane-notes.md "scripts/round-$N-ledgernote-apply.py" "scripts/round-$N-ledgernote-prep.sh" >/dev/null
echo "base $BASE"
echo "files scripts/round-$N-ledgernote-apply.py scripts/round-$N-ledgernote-prep.sh docs/lane-notes/w19.md docs/lane-notes.md"
echo "patch /tmp/module-$N-ledgernote.py"
