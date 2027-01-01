#!/bin/sh
# 17398 (w11): the watch calendar patches the one square that changed. Self-contained.
set -e
cd /tmp/sp
N=17398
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
if grep -q 'Round 17398' app-1.*.js 2>/dev/null; then
  echo "prep: this round is already on main, stopping"; exit 3
fi
cp "$0" scripts/round-$N-calpatch-prep.sh
chmod +x scripts/round-$N-calpatch-prep.sh
cat > "scripts/round-$N-calpatch-apply.py" <<'PYEOF'
#!/usr/bin/env python3
# 17398 (w11): the watch calendar patches the one square that changed.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17398'
EDITS = [
 ('    var calWrap = $("statsCalWrap"), calEl = $("statsCal");\n'
  '    if (calWrap && calEl) {\n'
  '      calWrap.hidden = !hasAny;\n'
  '      calEl.innerHTML = "";\n'
  '      if (hasAny) {',
  '    var calWrap = $("statsCalWrap"), calEl = $("statsCal");\n'
  '    if (calWrap && calEl) {\n'
  '      calWrap.hidden = !hasAny;\n'
  '      /* Round ' + NUM + ' (w11): every renderStats emptied the grid and appended all 103 squares again, and a play calls it -\n'
  '         measured on a six-row queue, one advance put 104 childList mutations on #statsCal while at most one square changed\n'
  '         (the today square, "1 sec" to "2 sec"), and often none did. The grid on screen is the same window now, so each\n'
  '         square is compared and only the ones whose class or title differ are touched; a different window (a new day, a\n'
  '         first render, a count that does not match) still rebuilds it whole. */\n'
  '      var calFrag3771 = document.createDocumentFragment();\n'
  '      var calPrev3771 = calEl.__calPrev3771 || null;\n'
  '      var calFull3771 = true, calSlot3771 = 0, calStartT3771 = 0, calDays3771 = 0;\n'
  '      if (!hasAny) { calEl.innerHTML = ""; calEl.__calPrev3771 = null; }\n'
  '      if (hasAny) {'),
 ('        var calStart = new Date(calToday.getTime());\n'
  '        calStart.setDate(calStart.getDate() - (((calToday.getDay() + 6) % 7) + 13 * 7));\n',
  '        var calStart = new Date(calToday.getTime());\n'
  '        calStart.setDate(calStart.getDate() - (((calToday.getDay() + 6) % 7) + 13 * 7));\n'
  '        // Round ' + NUM + ' (w11): the window this render draws, and whether the grid on screen is that same window.\n'
  '        calStartT3771 = calStart.getTime(); calDays3771 = 0;\n'
  '        for (var cdz3771 = 0; cdz3771 < 98; cdz3771++) { var cdzD3771 = new Date(calStart.getTime()); cdzD3771.setDate(cdzD3771.getDate() + cdz3771); if (cdzD3771 > calToday) break; calDays3771++; }\n'
  '        calFull3771 = !calPrev3771 || calPrev3771.start !== calStartT3771 || calPrev3771.n !== (7 + calDays3771) || calEl.children.length !== (7 + calDays3771);\n'),
 ('          calEl.appendChild(wdCell);\n',
  '          if (calFull3771) { calFrag3771.appendChild(wdCell); }\n'
  '          else { var wdHave3771 = calEl.children[calSlot3771]; if (!wdHave3771) { calFull3771 = true; calFrag3771.appendChild(wdCell); } else if (wdHave3771.textContent !== wdCell.textContent) { wdHave3771.textContent = wdCell.textContent; } }\n'
  '          calSlot3771++;\n'),
 ('          calEl.appendChild(cell);\n',
  '          if (calFull3771) { calFrag3771.appendChild(cell); }\n'
  '          else {\n'
  '            var have3771 = calEl.children[calSlot3771];\n'
  '            if (!have3771) { calFull3771 = true; calFrag3771.appendChild(cell); }\n'
  '            else {\n'
  '              if (have3771.className !== cell.className) have3771.className = cell.className;\n'
  '              if (have3771.title !== cell.title) { have3771.title = cell.title; have3771.setAttribute("aria-label", cell.title); }\n'
  '            }\n'
  '          }\n'
  '          calSlot3771++;\n'),
 ('        calEl.setAttribute("role", "img");\n'
  '        calEl.setAttribute("aria-label", T("Watch calendar, last 14 weeks"));\n'
  '      }\n'
  '    }',
  '        calEl.setAttribute("role", "img");\n'
  '        calEl.setAttribute("aria-label", T("Watch calendar, last 14 weeks"));\n'
  '      }\n'
  '      if (hasAny) {\n'
  '        if (calFull3771) { calEl.innerHTML = ""; while (calFrag3771.firstChild) calEl.appendChild(calFrag3771.firstChild); }\n'
  '        calEl.__calPrev3771 = { start: calStartT3771, n: calSlot3771 };\n'
  '      }\n'
  '    }'),
]
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
targets = [c for c in named if all(old in io.open(c, encoding='utf8').read() for old, _ in EDITS)]
print('apply: the stats painter is in ' + str(targets))
if len(targets) != 1:
    print('apply: REFUSED - expected every anchor in one bundle'); sys.exit(3)
path = targets[0]
b = io.open(path, encoding='utf8').read()
if ('Round ' + NUM) in b:
    print('apply: ' + path + ' already patches the grid')
else:
    for old, new in EDITS:
        if b.count(old) != 1:
            print('apply: REFUSED - anchor in %d places: %s' % (b.count(old), old.splitlines()[0][:70])); sys.exit(4)
        b = b.replace(old, new)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: ' + path + ' patches the squares that changed')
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
python3 "scripts/round-$N-calpatch-apply.py" "$N" || exit $?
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
T1="tests/round$N-the-watch-calendar-patches-the-one-square-that-changed.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): the watch calendar patches the one square that changed

Measured on the base with a six-row queue and counters patched in the page: one queue advance cost 91 ms in the handler, 2389
DOM mutations and 1319 ms of long tasks, and 104 of those mutations were #statsCal emptied and all 103 squares appended again -
while at most one square changed (the today square, "1 sec" to "2 sec") and often none did. The grid is compared now: same
window, same count, then only the squares whose class or title differ are touched. A different window - a new day, a first
render, a count that does not match - still rebuilds it whole. The hour bars are untouched this round.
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
FILES="index.html package.json $CHANGED scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md $T1 scripts/round-$N-calpatch-apply.py scripts/round-$N-calpatch-prep.sh"
python3 scripts/mkpatch.py --declarations-only rounds/NUMBERS.md "/tmp/module-$N-calpatch.py" "$BASE" $FILES $DEL >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $DEL"
echo "patch /tmp/module-$N-calpatch.py"
