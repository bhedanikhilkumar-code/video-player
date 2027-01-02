#!/bin/sh
# Round <N> (w16): the ask dialog's text box shows the app's focus ring.
# The app draws a 3px :focus-visible ring on every control (index.html ~line 280). The box inside its own ask dialog
# (vpAsk/vpConfirm) sets outline:none at #vpAskBg .vp-ask-in, which beats that plain :focus-visible rule, and only
# #vpAskBg .vp-ask-in:focus{border-color:...} was put back - a 1px border colour shift, no ring. Measured on the tip with
# the copy-link dialog open: the Cancel and Save chips in the same card read "3px solid rgb(54,129,111)", the box read
# "3px none". This puts the app's own ring back on that box, with the app's own offset. Idempotent; reads VP_NUM.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-the-ask-dialog-box-shows-the-ring.browser.cjs"
[ -f "scripts/round-$N-askring-prep.sh" ] || cp "$0" "scripts/round-$N-askring-prep.sh"
BASE="${VP_BASE:-origin/main}"
# The fixtures are chmod a-w, and a reset that cannot unlink one exits 128 and leaves the tree on the OLD tip - the guards
# then run against stale code while everything looks green. Make them writable and treat a failed reset as fatal.
chmod -R u+w tests/fixtures 2>/dev/null || true
if [ -n "$BASE" ] && git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null 2>&1; then
  git reset --hard --quiet "$BASE" || { echo "prep: the tree could not be reset to $BASE - stopping rather than gating a stale tree"; exit 4; }
fi
if git cat-file -e "$BASE:index.html" 2>/dev/null && git show "$BASE:index.html" | grep -q "eW16askring$N"; then
  echo "prep: this round is already on main, stopping"
  exit 3
fi
python3 - "$N" <<'PY'
import sys
N = sys.argv[1]
MARK = 'eW16askring' + N
html = open('index.html', encoding='utf-8', newline='').read()
old = '#vpAskBg .vp-ask-in:focus{border-color:var(--teal,#3a8a77);}'
new = ('#vpAskBg .vp-ask-in:focus{border-color:var(--teal,#3a8a77);}\n'
       '/* Round NNNNN (w16): this box sets outline:none at ID+class specificity, which beats the app\'s plain\n'
       '   :focus-visible rule, so a person tabbing into the ask dialog got a 1px border colour shift where every other\n'
       '   control in the same card gets the 3px ring. Measured: the Cancel and Save chips read "3px solid rgb(54,129,111)"\n'
       '   on keyboard focus, the box beside them read "3px none". The app\'s own ring and offset, for this one box.\n'
       '   MMMMM */\n'
       '#vpAskBg .vp-ask-in:focus-visible{outline:3px solid var(--ring);outline-offset:2px;}')
if MARK in html:
    print('prep: this tree already carries the round (marker %s), carrying on' % MARK)
elif html.count(old) != 1:
    raise SystemExit('prep: expected exactly one ask-dialog border rule, found %d' % html.count(old))
else:
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html.replace(old, new.replace('NNNNN', N).replace('MMMMM', MARK)))
    print('prep: the ask dialog box gets the ring back')
PY
if [ ! -f "$GUARD" ]; then
  cp /downloads/w16-listwords/guard-askring.cjs "$GUARD"
  sed -i "s/ROUNDNUM/$N/g" "$GUARD"
  echo "prep: wrote $GUARD"
fi
BASE=$(git rev-parse HEAD)
if [ -n "${VP_NUM:-}" ] && [ -f scripts/mkpatch.py ]; then
  PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py --declarations-only package.json "/tmp/patch-module-$N.py" "$BASE" index.html package.json "$GUARD" "scripts/round-$N-askring-prep.sh" >/dev/null 2>&1 || true
  printf '\nBASEFILE_41 = "package.json %s"\n' "$(git show "$BASE:package.json" | sha256sum | cut -d" " -f1)" >> "/tmp/patch-module-$N.py" 2>/dev/null || true
fi
echo "base $BASE"
echo "files index.html package.json $GUARD scripts/round-$N-askring-prep.sh"
echo "patch /tmp/patch-module-$N.py"
echo "delete"
