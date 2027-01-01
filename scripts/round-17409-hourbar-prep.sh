#!/bin/sh
# w11: the hour chart patches the one bar that changed. Self-contained; N comes from the file name.
set -e
cd /tmp/sp
N=$(basename "$0" | sed -n 's/^round-\([0-9][0-9]*\)-hourbar-prep\.sh$/\1/p')
[ -n "$N" ] || { echo "prep: rename me to round-<number>-hourbar-prep.sh" >&2; exit 2; }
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
for d in /tmp/land-tooling-*; do
  [ -d "$d" ] || continue
  find "$d" -maxdepth 0 -mmin +45 -exec rm -rf {} + 2>/dev/null || true
done
BASE="$(git rev-parse HEAD)"
if grep -q "Round $N " app-1.*.js 2>/dev/null; then
  echo "prep: this round is already on main, stopping"; exit 3
fi
cp "$0" scripts/round-$N-hourbar-prep.sh
chmod +x scripts/round-$N-hourbar-prep.sh
cat > "scripts/round-$N-hourbar-apply.py" <<'PYEOF'
#!/usr/bin/env python3
# w11: the hour chart patches the one bar that changed.
import glob, hashlib, io, os, sys
NUM = sys.argv[1]
EDITS = [
 ('      hWrap.hidden = !hasAny;\n'
  '      hEl.innerHTML = ""; hSum.textContent = "";\n'
  '      if (hasAny) {',
  '      hWrap.hidden = !hasAny;\n'
  '      /* Round ' + NUM + ' (w11): every renderStats emptied the hour chart and appended all 24 columns again, and a play calls\n'
  '         it - measured on a six-row queue, one advance put 25 childList mutations on #statsHours while at most one bar\n'
  '         changed (the hour being watched, its tooltip "1 sec" to "2 sec"). The columns on screen are compared now and only\n'
  '         the ones whose class, height, title or label differ are touched; a first render, a language change or a count that\n'
  '         does not match still rebuilds the chart whole. */\n'
  '      var hFrag3772 = document.createDocumentFragment(), hSlot3772 = 0, hFull3772 = true;\n'
  '      if (!hasAny) { hEl.innerHTML = ""; hEl.__hPrev3772 = null; }\n'
  '      hSum.textContent = "";\n'
  '      if (hasAny) {\n'
  '        hFull3772 = !hEl.__hPrev3772 || hEl.__hPrev3772.lang !== (prefs.lang || "") || hEl.children.length !== 24;'),
 ('          col2.appendChild(bar2); col2.appendChild(lab2); hEl.appendChild(col2);\n',
  '          col2.appendChild(bar2); col2.appendChild(lab2);\n'
  '          if (hFull3772) { hFrag3772.appendChild(col2); }\n'
  '          else {\n'
  '            var hHave3772 = hEl.children[hSlot3772];\n'
  '            if (!hHave3772) { hFull3772 = true; hFrag3772.appendChild(col2); }\n'
  '            else {\n'
  '              var hBar3772 = hHave3772.children[0], hLab3772 = hHave3772.children[1];\n'
  '              if (hBar3772 && hBar3772.className !== bar2.className) hBar3772.className = bar2.className;\n'
  '              if (hBar3772 && hBar3772.style.height !== bar2.style.height) hBar3772.style.height = bar2.style.height;\n'
  '              if (hBar3772 && hBar3772.title !== bar2.title) hBar3772.title = bar2.title;\n'
  '              if (hLab3772 && hLab3772.textContent !== lab2.textContent) hLab3772.textContent = lab2.textContent;\n'
  '            }\n'
  '          }\n'
  '          hSlot3772++;\n'),
 ('        hEl.setAttribute("role", "img");\n'
  '        hEl.setAttribute("aria-label", T("Watch time by hour of day"));',
  '        if (hFull3772) { hEl.innerHTML = ""; while (hFrag3772.firstChild) hEl.appendChild(hFrag3772.firstChild); }\n'
  '        hEl.__hPrev3772 = { lang: prefs.lang || "" };\n'
  '        hEl.setAttribute("role", "img");\n'
  '        hEl.setAttribute("aria-label", T("Watch time by hour of day"));'),
]
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
targets = [c for c in named if all(old in io.open(c, encoding='utf8').read() for old, _ in EDITS)]
print('apply: the hour painter is in ' + str(targets))
if len(targets) != 1:
    print('apply: REFUSED - expected every anchor in one bundle'); sys.exit(3)
path = targets[0]
b = io.open(path, encoding='utf8').read()
if ('Round ' + NUM) in b:
    print('apply: ' + path + ' already patches the bars')
else:
    for old, new in EDITS:
        if b.count(old) != 1:
            print('apply: REFUSED - anchor in %d places: %s' % (b.count(old), old.splitlines()[0][:70])); sys.exit(4)
        b = b.replace(old, new)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: ' + path + ' patches the bars that changed')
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
python3 "scripts/round-$N-hourbar-apply.py" "$N" || exit $?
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
T1="tests/round$N-the-hour-chart-patches-the-one-bar-that-changed.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the hour chart patches the one bar that changed

Same shape as 17398 on #statsHours: every renderStats emptied the chart and appended all 24 columns again - measured on a
six-row queue, one advance put 25 childList mutations there while at most one bar changed (the hour being watched, its tooltip
"1 sec" to "2 sec"). The columns on screen are compared now and only the ones whose class, height, title or label differ are
touched; a first render, a language change or a count that does not match still rebuilds the chart whole.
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
FILES="index.html package.json $CHANGED scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md $T1 scripts/round-$N-hourbar-apply.py scripts/round-$N-hourbar-prep.sh"
python3 scripts/mkpatch.py --declarations-only rounds/NUMBERS.md "/tmp/module-$N-hourbar.py" "$BASE" $FILES $DEL >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $DEL"
echo "patch /tmp/module-$N-hourbar.py"
