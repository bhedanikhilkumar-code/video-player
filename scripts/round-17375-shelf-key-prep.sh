#!/bin/sh
# Round 17375 (test-only): the duplicate-id guard seeds the shelf's own key shape.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=17375
GUARD="tests/round9386-no-duplicate-ids-in-any-state.browser.cjs"
PREP="scripts/round-$N-shelf-key-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
BASE_CHK=$(git rev-parse HEAD)
if git cat-file -e "$BASE_CHK:$GUARD" 2>/dev/null && git show "$BASE_CHK:$GUARD" | grep -q "file:clip"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - <<'PYG'
p = 'tests/round9386-no-duplicate-ids-in-any-state.browser.cjs'
s = open(p, encoding='utf-8').read()
OLD = """    for (let i = 0; i < 6; i++) hist['clip' + i + '.mp4'] = { p: i + 1, t: now - i * 1000, d: 120 };"""
NEW = """    /* The shelf's keys are `file:<name>|<size>|<modified>` since round 16288, and the reader deletes every key that is not -
       measured on the tip 2026-01-01 04:53 IST: this seed wrote plain `clip0.mp4` keys, the reader wrote the cleaned map back,
       and the store was empty after the reload ("stored": 0) so the guard measured a library it had never filled. With the
       shape below the store keeps all six and #lpRecsList505 paints six rows (04:55 IST). */
    for (let i = 0; i < 6; i++) hist['file:clip' + i + '.mp4|12345|' + (now - i * 1000)] = { p: i + 1, t: now - i * 1000, d: 120 };"""
if s.count(OLD) != 1:
    raise SystemExit('prep: REFUSED - the seed line matched ' + str(s.count(OLD)) + ' time(s)')
open(p, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW, 1))
print('prep: the duplicate-id guard seeds the shelf key shape the reader accepts')
PYG
if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-shelf-key.py" "$BASE" "$GUARD" "$PREP" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-shelf-key.py"
echo "base $BASE"
echo "files $GUARD $PREP"
echo "delete"
echo "patch /tmp/module-$N-shelf-key.py"
