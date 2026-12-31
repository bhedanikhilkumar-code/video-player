#!/bin/sh
# 17358 (w11): a device file that ends says so when the video queue waits. Self-contained.
set -e
cd /tmp/sp
N=17358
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
if grep -q 'Round 17358' app-1.*.js 2>/dev/null; then
  echo "prep: this round is already on main, stopping"; exit 3
fi
cp "$0" scripts/round-$N-fileend-prep.sh
chmod +x scripts/round-$N-fileend-prep.sh
cat > "scripts/round-$N-fileend-apply.py" <<'PYEOF'
#!/usr/bin/env python3
# 17358 (w11): a device file that ends says so when the video queue waits.
import glob, hashlib, io, os, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17358'
OLD = ('    } catch (e) {}\n'
       '  });\n'
       '\n'
       '  /* Repeat this video N times (round 208 new 1):')
NEW = ('    } catch (e) {}\n'
       '  });\n'
       '\n'
       '  /* Round ' + NUM + ' (w11): a device file that reached its end with rows waiting in the video queue said nothing at all -\n'
       '     measured with the twenty-second webm and a two-row queue: no up-next bar, no toast, no queue line, no advance, so a\n'
       '     person could not tell whether the queue was still coming or the player had stopped. The file list has its own end\n'
       '     line ("This is the last file in the list.") and a saved video has its own countdown; the case in between was silent.\n'
       '     It names the wait now, through the queue\'s own line so the panel and the toast carry it the same way. */\n'
       '  var lpQWaitEnd = $("lpVideo");\n'
       '  if (lpQWaitEnd) lpQWaitEnd.addEventListener("ended", function () {\n'
       '    if (lpQWaitEnd.hidden || prefs.privateView) return;\n'
       '    if (prefs.loop) return;\n'
       '    var nx = $("lpNext");\n'
       '    if (nx && !nx.disabled) return;\n'
       '    if (!lib.queue.length) return;\n'
       '    if (typeof window.__vpQLoop317 === "function" && window.__vpQLoop317()) return;\n'
       '    sayQueueLine12435(lib.queue.length === 1\n'
       '      ? T("This file ended. 1 video waits in the queue.")\n'
       '      : T("This file ended. {n} videos wait in the queue.").replace("{n}", lib.queue.length));\n'
       '  });\n'
       '\n'
       '  /* Repeat this video N times (round 208 new 1):')
TR_OLD = '    "This is the last file in the list.": ["यह सूची की आख़िरी फ़ाइल है.", "આ યાદીની છેલ્લી ફાઇલ છે."],\n'
TR_NEW = (TR_OLD +
          '    "This file ended. {n} videos wait in the queue.": ["यह फ़ाइल ख़त्म हुई. कतार में {n} वीडियो इंतज़ार कर रहे हैं.", "આ ફાઇલ પૂરી થઈ. કતારમાં {n} વિડિયો રાહ જોઈ રહ્યા છે."],\n'
          '    "This file ended. 1 video waits in the queue.": ["यह फ़ाइल ख़त्म हुई. कतार में 1 वीडियो इंतज़ार कर रहा है.", "આ ફાઇલ પૂરી થઈ. કતારમાં 1 વિડિયો રાહ જોઈ રહ્યો છે."],\n')
html = io.open('index.html', encoding='utf8').read()
named = [c for c in sorted(glob.glob('app-*.js')) if c in html]
targets = [c for c in named if OLD in io.open(c, encoding='utf8').read() and TR_OLD in io.open(c, encoding='utf8').read()]
print('apply: the file-ended path and the copy table are in ' + str(targets))
if len(targets) != 1:
    print('apply: REFUSED - expected both anchors in one bundle'); sys.exit(3)
path = targets[0]
b = io.open(path, encoding='utf8').read()
if ('Round ' + NUM) in b:
    print('apply: ' + path + ' already names the wait')
else:
    for old in (OLD, TR_OLD):
        if b.count(old) != 1:
            print('apply: REFUSED - anchor in %d places' % b.count(old)); sys.exit(4)
    b = b.replace(OLD, NEW).replace(TR_OLD, TR_NEW)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: ' + path + ' names the wait at a file end')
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
python3 "scripts/round-$N-fileend-apply.py" "$N" || exit $?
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
T1="tests/round$N-a-device-file-that-ends-names-the-waiting-queue.browser.cjs"
[ -f "$T1" ] || { echo "prep: the guard is not in the tree: $T1" >&2; exit 4; }
NOTE="docs/lane-notes/w11.md"
if ! grep -q "^## Round $N (w11)" "$NOTE" 2>/dev/null; then
  cat >> "$NOTE" <<LANENOTE

## Round $N (w11): a device file that ends names the videos waiting in the queue

A device file is deliberately not a video-queue row: the app keeps a file queue of its own ("This is the last file in the
list.", "Edit playing file queue", "Remove queued file") and the video queue's up-next countdown is reached only from the
queue's own end path, so the file was right not to start the next row. What was wrong was the silence: measured with the
twenty-second webm and a two-row queue, the file played to 0:20 / 0:20 and then nothing was said at all - no bar, no toast,
no queue line, no advance - so a person could not tell whether the queue was still coming or the player had stopped. It now
says "This file ended. 2 videos wait in the queue." through the queue's own line (the panel when it is on screen, the toast
otherwise), and stays quiet when nothing waits, when a next file exists, when loop is on, or while a queue loop owns the end.
New copy in English, Hindi and Gujarati.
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
FILES="index.html package.json $CHANGED scripts/bundles.manifest docs/lane-notes.md docs/lane-notes/w11.md $T1 scripts/round-$N-fileend-apply.py scripts/round-$N-fileend-prep.sh"
python3 scripts/mkpatch.py --declarations-only rounds/NUMBERS.md "/tmp/module-$N-fileend.py" "$BASE" $FILES $DEL >/dev/null
echo "base $BASE"
echo "files $FILES"
echo "delete $DEL"
echo "patch /tmp/module-$N-fileend.py"
