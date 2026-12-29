#!/bin/sh
# Prep for the seam-notes docs round. Claims its number when it acts, renames its own files, prints its plan every run.
set -e
cd "$(dirname "$0")/.."
git fetch origin main --quiet || true
BASE="${1:-$(git rev-parse origin/main)}"
git reset --hard "$BASE" >/dev/null
git ls-files --others --exclude-standard | while IFS= read -r f; do
  case "$f" in
    scripts/round-*-seamnotes-apply.py|scripts/round-*-seamnotes-prep.sh) continue ;;
    scripts/round-*|tests/round*|tests/12732ING-*|tests/PROBE-*) echo "prep: removing leftover $f" >&2; rm -f "$f" ;;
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
if [ -f scripts/round-12732-seamnotes-apply.py ] && [ ! -f "scripts/round-$N-seamnotes-apply.py" ]; then
  sed -i "s/12732/$N/g" scripts/round-12732-seamnotes-apply.py
  mv scripts/round-12732-seamnotes-apply.py "scripts/round-$N-seamnotes-apply.py"
fi
if [ -f "/tmp/msg-$N.txt" ] && [ -f "/tmp/title-$N.txt" ] && [ -f "/tmp/body-$N.txt" ]; then :; else
  printf '%s\n' "Round $N (w19): four measurements in the multi-tab and storage seam" > "/tmp/msg-$N.txt"
  printf '%s\n' "Round $N (w19): four measurements in the multi-tab and storage seam" > "/tmp/title-$N.txt"
  cat > "/tmp/body-$N.txt" <<BODY
Docs only, no page change. Records four measurements made against main on 2026-12-19, each driven in a browser: the backup's
real coverage against the storage card's "export a backup first" hint; the bin counting both of its losses; the near-full
warning firing at 80% of the measured 5,200,000-character cap, which is the same 5 MB its own size column shows; and four
cross-tab answers (a backup in a stale tab carries another tab's save, the export's flush does not overwrite it, an import
survives a save from a tab that booted before it, and two tabs do not each create an automatic restore point).

It also records the one question left open - whether the restore-points card in one tab notices a point another tab saved - and
why it could not be answered: both tabs create an automatic point at boot, so the card was never empty. A lane picking it up
should empty the store in both tabs first.
BODY
fi
if [ -f scripts/round-12732-seamnotes-prep.sh ] && [ ! -f "scripts/round-$N-seamnotes-prep.sh" ]; then
  sed -i "s/12732/$N/g" scripts/round-12732-seamnotes-prep.sh
  mv scripts/round-12732-seamnotes-prep.sh "scripts/round-$N-seamnotes-prep.sh"
fi
python3 "scripts/round-$N-seamnotes-apply.py" || exit $?
echo "base $BASE"
python3 scripts/mkpatch.py "/tmp/module-$N-seamnotes.py" "$BASE" docs/lane-notes/w19.md docs/lane-notes.md rounds/NUMBERS.md "scripts/round-$N-seamnotes-apply.py" "scripts/round-$N-seamnotes-prep.sh" >/dev/null
echo "files scripts/round-$N-seamnotes-apply.py scripts/round-$N-seamnotes-prep.sh docs/lane-notes/w19.md docs/lane-notes.md rounds/NUMBERS.md"
echo "patch /tmp/module-$N-seamnotes.py"
