#!/bin/sh
# Round 17356 (test-only): the queue-keys guard clears the search box before it presses q.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=17356
GUARD="tests/round14205-the-queue-keys-wait-for-a-link-and-the-slash-does-not-steal.browser.cjs"
PREP="scripts/round-$N-q-focus-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
BASE_CHK=$(git rev-parse HEAD)
if git cat-file -e "$BASE_CHK:$GUARD" 2>/dev/null && git show "$BASE_CHK:$GUARD" | grep -q "premise: focus is not in a box when q is pressed"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - <<'PYG'
p = 'tests/round14205-the-queue-keys-wait-for-a-link-and-the-slash-does-not-steal.browser.cjs'
s = open(p, encoding='utf-8').read()
OLD = """  await quietKeys('with a file open');
  await press('q', 900);"""
NEW = """  await quietKeys('with a file open');
  /* Guard's own state, measured 2026-01-01 04:29 IST: the keydown target was `libSearch` - an INPUT - so both q handlers
     skipped the key and the app rightly ignored it. A key pressed into a search box is not the app's q at all. The box is
     cleared and blurred, and the premise is asserted, so a red below is about the app and not about focus. */
  await p.evaluate(() => {
    const b = document.getElementById('libSearch');
    if (b) { b.value = ''; b.dispatchEvent(new Event('input', { bubbles: true })); b.blur(); }
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  });
  await p.waitForTimeout(150);
  const focused = await p.evaluate(() => { const a = document.activeElement; return a ? (a.id || a.tagName) : 'none'; });
  assert.ok(!/libSearch|INPUT|TEXTAREA/.test(focused), 'premise: focus is not in a box when q is pressed: ' + focused);
  await press('q', 900);"""
if s.count(OLD) != 1:
    raise SystemExit('prep: REFUSED - the q press matched ' + str(s.count(OLD)) + ' time(s)')
open(p, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW, 1))
print('prep: the queue-keys guard clears and blurs the search box before q, and asserts the premise')
PYG
if [ ! -f "$GUARD" ]; then echo "prep: REFUSED - the round's guard is missing: $GUARD"; exit 1; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-q-focus.py" "$BASE" "$GUARD" "$PREP" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-q-focus.py"
echo "base $BASE"
echo "files $GUARD $PREP"
echo "delete"
echo "patch /tmp/module-$N-q-focus.py"
