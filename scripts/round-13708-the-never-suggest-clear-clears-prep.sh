#!/bin/sh
# Round 13708 (w11): the never-suggest clear clears.
set -e
cd "$(dirname "$0")/.."
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-the-never-suggest-clear-clears-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: cannot read the round number from this file's name" >&2; exit 2; }
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
git reset --hard --quiet origin/main
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
OLD_BUNDLE=$(ls app-1.*.js | head -1)
python3 "scripts/round-$N-the-never-suggest-clear-clears-apply.py" || exit $?
BASEVER=$(python3 -c "import json;print(json.load(open('package.json'))['version'])")
NEWVER=$(python3 - "$BASEVER" <<'PY'
import sys
major, minor, patch = [int(x) for x in sys.argv[1].split('.')]
print('%d.%d.%d' % ((major + 1, 0, 0) if minor >= 9 else (major, minor + 1, 0)))
PY
)
python3 - "$NEWVER" <<'PY'
import json, sys
p = 'package.json'
raw = open(p, encoding='utf8').read()
old = json.loads(raw)['version']
new = sys.argv[1]
if new == old:
    raise SystemExit('prep: the version is already ' + old)
if [int(x) for x in new.split('.')] <= [int(x) for x in old.split('.')]:
    raise SystemExit('prep: refusing to write a version that is not ahead of the base (' + old + ' -> ' + new + ')')
open(p, 'w', encoding='utf8').write(raw.replace('"version": "%s"' % old, '"version": "%s"' % new, 1))
now = json.load(open(p))['version']
if now != new:
    raise SystemExit('prep: wrote ' + now + ' but meant ' + new)
print('prep: version ' + old + ' -> ' + now)
PY
TEST="tests/round$N-the-never-suggest-clear-clears.browser.cjs"
[ -f "$TEST" ] || { echo "prep: the round's guard is not in the tree: $TEST" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<'LANENOTE'

## Round 13708 (w11): the never-suggest clear clears

The Settings and help card's "Clear the never-suggest list" chip called `vpConfirm` with the callback in the label's place:
`window.vpConfirm(T("Clear the never-suggest list") + "?", doClear)`. vpConfirm's second argument is the OK button's label, so
the dialog printed the whole function body as a button - `function doClear() { prefs.never316 = []; savePrefs(); ... }` - and
never called it. Measured on the base, through the app's own controls: open Settings and help, click the chip, the dialog reads
"Clear the never-suggest list?" with Cancel and that source-code button; clicking the source-code button changed no localStorage
key, left prefs.never316 holding its two ids, and showed no toast. The list could not be cleared from the UI at all.

The chip now passes the label the dialog expects and clears on a yes: `vpConfirm(T("Clear the never-suggest list") + "?",
T("Clear")).then(function (ok) { if (ok) doClear(); })`. Cancel still changes nothing.

Guard: tests/round13708-the-never-suggest-clear-clears.browser.cjs seeds two never-suggest ids, opens Settings and help the way a
person does, clicks the chip, and asserts the confirm button is a label rather than a function body, that Cancel leaves the two
ids alone, and that confirming empties the list and says "Never-suggest list cleared." Red on the base at "the confirm button is
a label, not a function body: \"function doClear() { prefs.never316 = []; ... }\"". This one was found by the confirm survey
main asked for, which is the third of its kind tonight: a control that answers nothing while the dialog says it will.
LANENOTE
fi
IDX="docs/lane-notes.md"
COUNT=$(grep -c '^## ' "$NOTE")
python3 - "$IDX" "$COUNT" <<'PYIDX'
import re, sys
path, count = sys.argv[1], sys.argv[2]
text = open(path, encoding='utf-8').read()
new, n = re.subn(r'(\| \[w11\.md\]\(lane-notes/w11\.md\) \| )\d+( \|)',
                 lambda m: m.group(1) + count + m.group(2), text, count=1)
if n != 1:
    raise SystemExit('prep: docs/lane-notes.md has no row for w11.md to count')
open(path, 'w', encoding='utf-8').write(new)
print('prep: the w11 row in docs/lane-notes.md now says ' + count)
PYIDX
NUMROW="| $N | w11 | $(date +%Y-%m-%d) | Round $N (w11): the never-suggest clear clears |"
grep -qF "| $N | w11 |" rounds/NUMBERS.md 2>/dev/null || printf '%s\n' "$NUMROW" >> rounds/NUMBERS.md
printf '%s\n' "Round $N (w11): the never-suggest clear clears" > "/tmp/msg-$N.txt"
printf '%s\n' "Round $N (w11): the never-suggest clear clears" > "/tmp/title-$N.txt"
cat > "/tmp/body-$N.txt" <<'BODY'
The Settings and help card's "Clear the never-suggest list" chip called vpConfirm with the callback where the OK button's label
goes: `window.vpConfirm(T("Clear the never-suggest list") + "?", doClear)`. The dialog therefore printed the function body as a
button, and vpConfirm never called it.

Measured on the base through the app's own controls: open Settings and help, click the chip, and the dialog reads "Clear the
never-suggest list?" with Cancel and a second button whose label is `function doClear() { prefs.never316 = []; savePrefs();
neverPaint316(); toast(T("Never-suggest list cleared.")); }`. Clicking that button changed no localStorage key, left
prefs.never316 holding its two ids, and showed no toast. Cancel, correctly, changed nothing either - so the list could not be
cleared from the UI at all.

The chip now passes the label the dialog expects and clears on a yes: `vpConfirm(T("Clear the never-suggest list") + "?",
T("Clear")).then(function (ok) { if (ok) doClear(); })`.

The guard seeds two never-suggest ids, opens Settings and help, clicks the chip, and asserts the confirm button is a label
rather than a function body, that Cancel leaves both ids, and that confirming empties the list and says "Never-suggest list
cleared." Red on the base at "the confirm button is a label, not a function body: \"function doClear() { ... }\"".

Found by the confirm survey: a dialog that says it will clear something, offering a button that does nothing, is the same shape
as tonight's other two - a backup card claiming a backup that never left, and a toast announcing a download nobody asked for.

User-facing: the Clear chip in Settings now asks a plain question with a Clear button, and clearing actually clears.
BODY
BUNDLE_NEW=$(sed -n '2p' "/tmp/round-$N-bundle.txt")
[ -n "$BUNDLE_NEW" ] || { echo "prep: the apply did not record the bundle names" >&2; exit 6; }
FILES="index.html scripts/bundles.manifest $BUNDLE_NEW package.json $TEST scripts/round-$N-the-never-suggest-clear-clears-apply.py scripts/round-$N-the-never-suggest-clear-clears-prep.sh docs/lane-notes/w11.md docs/lane-notes.md rounds/NUMBERS.md"
python3 scripts/mkpatch.py "/tmp/module-$N-never-clear.py" "$BASE" $FILES "$OLD_BUNDLE" >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $OLD_BUNDLE"
echo "patch /tmp/module-$N-never-clear.py"
