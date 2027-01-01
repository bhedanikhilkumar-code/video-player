#!/bin/sh
# 17336 (w11): remove-duplicates answers on an empty queue. Self-contained.
set -e
cd /tmp/sp
N=17336
git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main
BASE="${VP_TREE_BASE:-${VP_BASE:-$(git rev-parse HEAD)}}"
TIP=$(git rev-parse origin/main)
if [ "$BASE" != "$TIP" ] && git merge-base --is-ancestor "$BASE" "$TIP" 2>/dev/null; then BASE="$TIP"; fi
git reset --hard --quiet "$BASE"
OLDS=$(git show HEAD:index.html | grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' | sort -u | tr '\n' ' ')
for f in app-*.[0-9a-f]*.js; do
  [ -e "$f" ] || continue
  git ls-files --error-unmatch "$f" >/dev/null 2>&1 && continue
  rm -f "$f"
done
BASE="$(git rev-parse HEAD)"
if grep -q 'Round 17336' app-1.*.js 2>/dev/null; then
  echo "prep: this round is already on main, stopping"; exit 3
fi
cp "$0" scripts/round-$N-qdedupe-prep.sh
chmod +x scripts/round-$N-qdedupe-prep.sh
cat > "scripts/round-$N-qdedupe-apply.py" <<'PYEOF'
#!/usr/bin/env python3
# 17336 (w11): remove-duplicates answers on an empty queue.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17336'
OLD = ('addEventListener("click", function () {\n'
       '    // Round 292 fix 5: rows before the qAfter removal pointer shifting down never moved')
NEW = ('addEventListener("click", function () {\n'
       '    /* Round ' + NUM + ' (w11): with nothing in the queue this chip did nothing and said nothing - no toast, no panel, no\n'
       '       queue note - while the two chips beside it answer ("The queue is already empty." from Clear, "Nothing to continue\n'
       '       yet..." from Continue). Measured on an empty library: the press redrew the panel and left no word behind, so a\n'
       '       person could not tell it from a broken chip. It answers in Clear\'s own sentence now. */\n'
       '    if (!lib.queue.length) { toast(T("The queue is already empty.")); return; }\n'
       '    // Round 292 fix 5: rows before the qAfter removal pointer shifting down never moved')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
targets = [c for c in named if OLD in io.open(c, encoding='utf8').read()]
print('apply: the remove-duplicates handler is in ' + str(targets))
if len(targets) != 1:
    print('apply: REFUSED - expected the handler in one bundle'); sys.exit(3)
path = targets[0]
b = io.open(path, encoding='utf8').read()
if ('Round ' + NUM) in b:
    print('apply: ' + path + ' already answers on an empty queue')
else:
    io.open(path, 'w', encoding='utf8', newline='\n').write(b.replace(OLD, NEW))
    print('apply: ' + path + ' answers on an empty queue')
data = open(path, 'rb').read()
num = path.split('.')[0].split('-')[1]
new = 'app-' + num + '.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
if new != path:
    os.rename(path, new)
    html = html.replace(path, new)
    mf = 'scripts/bundles.manifest'
    m = io.open(mf, encoding='utf8').read()
    oldline = path + ' ' + path.split('.')[1]
    newline = new + ' ' + new.split('.')[1]
    if oldline in m:
        m = m.replace(oldline, newline)
    else:
        m = '\n'.join([l for l in m.split('\n') if not l.startswith(path + ' ')])
        m = newline + '\n' + m if m.strip() else newline + '\n'
    io.open(mf, 'w', encoding='utf8', newline='\n').write(m)
    if new not in html:
        print('apply: REFUSED - index.html does not name ' + new); sys.exit(6)
    io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
    print('apply: renamed ' + path + ' to ' + new)
print('apply: done')
sys.exit(0)
PYEOF
cat > "tests/round$N-remove-duplicates-answers-on-an-empty-queue.browser.cjs" <<'TEOF'
// Round 17336 (w11): "Remove duplicates" on an empty queue did nothing and said nothing, while the chips beside it answer.
// GUARD-BUDGET: 90 s
const assert = require('node:assert/strict');
const path = require('node:path');
process.chdir(path.join(__dirname, '..'));
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [], playlists: [] }));
  });
  await boot();
  await p.waitForTimeout(1000);
  const hit = await p.evaluate(() => {
    const b = document.getElementById('dedupeQueueBtn');
    if (!b) return 'missing';
    if (b.disabled) return 'disabled';
    b.click(); return 'clicked';
  });
  assert.equal(hit, 'clicked', 'the chip answers a press - got ' + JSON.stringify(hit));
  await p.waitForFunction(() => ((document.getElementById('vpToast') || {}).textContent || '').trim().length > 0, null, { timeout: 8000 });
  const said = await p.evaluate(() => ({
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    queue: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').queue || []).length,
  }));
  assert.match(said.toast, /The queue is already empty\./, 'the chip says why it did nothing - got ' + JSON.stringify(said));
  assert.equal(said.queue, 0, 'an empty queue is still empty, got ' + JSON.stringify(said));
  assert.deepEqual(errors, []);
  console.log('round17336: remove duplicates says the queue is already empty');
});
TEOF
python3 "scripts/round-$N-qdedupe-apply.py" "$N" || exit $?
NEWS=$(grep -o 'app-[0-9]\.[0-9a-f]\{10\}\.js' index.html | sort -u | tr '\n' ' ')
[ "$NEWS" != "$OLDS" ] || { echo "prep: no bundle was rewritten" >&2; exit 5; }
DEL=""
for f in $OLDS; do
  case " $NEWS " in *" $f "*) ;; *) DEL="$DEL $f" ;; esac
done
DEL=$(printf '%s' "$DEL" | sed 's/^ *//;s/ *$//')
CHANGED=""
for f in $NEWS; do
  case " $OLDS " in *" $f "*) ;; *) CHANGED="$CHANGED $f" ;; esac
done
CHANGED=$(printf '%s' "$CHANGED" | sed 's/^ *//;s/ *$//')
[ -n "$DEL" ] || { echo "prep: no bundle name changed, so there is nothing to delete" >&2; exit 6; }
T1="tests/round$N-remove-duplicates-answers-on-an-empty-queue.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): remove-duplicates answers on an empty queue

"Remove duplicates" on an empty queue did nothing and said nothing: no toast, no ask panel, no queue note, while the two chips
beside it answer ("The queue is already empty." from Clear, "Nothing to continue yet..." from Continue). Measured on an empty
library with the press going through - the panel redrew and left no word behind, so a person could not tell it from a broken
chip. It answers in Clear's own sentence now and leaves the queue alone. No new copy. The other three silent chips on an empty
queue (favourites-to-top, favourites-unwatched, history-to-queue) are measured the same way and are next.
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
PYIDX
FILES="index.html package.json $CHANGED scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md $T1 scripts/round-$N-qdedupe-apply.py scripts/round-$N-qdedupe-prep.sh"
python3 scripts/mkpatch.py --declarations-only rounds/NUMBERS.md "/tmp/module-$N-qdedupe.py" "$BASE" $FILES $DEL >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $DEL"
echo "patch /tmp/module-$N-qdedupe.py"
