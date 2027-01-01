#!/bin/sh
# Round <N> (w16): removing a queue row says so, and the row names both keys that remove it. Idempotent; reads VP_NUM.
# The two bundles are relinked here; the deletion of the old ones travels in this module's WHOLEFILE "absent" lines, not on
# the landing's command line.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-removing-a-queue-row-says-so.browser.cjs"
# the round commits this script, so it has to be in the tree it lands from
[ -f "scripts/round-$N-queue-prep.sh" ] || cp "$0" "scripts/round-$N-queue-prep.sh"
if [ -n "${VP_BASE:-}" ]; then git reset --hard --quiet "$VP_BASE"; fi
# the bundle the page names is the one to relink; anything else in those two slots is a stray from an earlier run
OLD1=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
OLD3=$(grep -o 'app-3\.[a-f0-9]*\.js' index.html | head -1)
[ -n "$OLD1" ] || OLD1=$(git ls-files 'app-1.*.js' | head -1)
[ -n "$OLD3" ] || OLD3=$(git ls-files 'app-3.*.js' | head -1)
for f in app-1.*.js app-3.*.js; do
  [ -e "$f" ] || continue
  [ "$f" = "$OLD1" ] && continue
  [ "$f" = "$OLD3" ] && continue
  echo "prep: removing stray $f, which index.html does not name"
  rm -f "$f"
done
SHA1_OLD=$(sha256sum "$OLD1" | cut -d' ' -f1)
SHA3_OLD=$(sha256sum "$OLD3" | cut -d' ' -f1)
python3 - "$N" <<'PY'
import sys
num = sys.argv[1]
# 1. the row button names both keys that remove it
p3 = [f for f in __import__('glob').glob('app-3.*.js')][0]
s = open(p3, encoding='utf-8').read()
old_keys = 'b.setAttribute("aria-keyshortcuts","Delete");'
new_keys = 'b.setAttribute("aria-keyshortcuts","Delete Backspace");'
if new_keys in s:
    print('prep: the row already names both keys')
elif old_keys in s:
    s = s.replace(old_keys, new_keys, 1)
    print('prep: the row button now names Delete and Backspace')
else:
    raise SystemExit('prep: the row shortcut line is not in ' + p3)
# 2. a row that is not the open file announces its removal too
old_else = '    else if (i < localIndex) localIndex--;'
new_else = ('    /* Round ' + num + ' (w16): only the open file\'s removal said anything, so a person using a screen reader heard\n'
            '       nothing when another row went. Every removal now says which file left the selection. */\n'
            '    else { setStickyMsg5570(function () { return T("Removed {name} from the selection.").replace("{name}", name); }); if (i < localIndex) localIndex--; }')
if new_else in s:
    print('prep: the removal already announces every row')
elif old_else in s:
    s = s.replace(old_else, new_else, 1)
    print('prep: every removal announces the row it removed')
else:
    raise SystemExit('prep: the removal branch is not in ' + p3)
open(p3, 'w', encoding='utf-8', newline='\n').write(s)
# 3. the new sentence in Hindi and Gujarati, beside the app's existing wording for the same action
p1 = [f for f in __import__('glob').glob('app-1.*.js')][0]
t = open(p1, encoding='utf-8').read()
anchor = '"Removed {name} from the selection while it was open. Playback stopped.": ['
i = t.find(anchor)
if i < 0:
    raise SystemExit('prep: the dictionary anchor is not in ' + p1)
j = t.find('\n', i)
entry = ('\n    "Removed {name} from the selection.": ["{name} \u091a\u092f\u0928 \u0938\u0947 \u0939\u091f \u0917\u0908.", '
         '"{name} \u0aaa\u0ab8\u0a82\u0aa6\u0a97\u0ac0\u0aae\u0abe\u0a82\u0aa5\u0ac0 \u0aa6\u0ac2\u0ab0 \u0aa5\u0a88."],')
if '"Removed {name} from the selection.":' in t:
    print('prep: the sentence is already translated')
else:
    t = t[:j] + entry + t[j:]
    open(p1, 'w', encoding='utf-8', newline='\n').write(t)
    print('prep: added the Hindi and Gujarati line')
PY
python3 - "$N" "$GUARD" <<'PYGUARD'
import base64, sys
num, path = sys.argv[1], sys.argv[2]
PAYLOAD = "Ly8gR1VBUkQtQlVER0VUOiA2MCBzIC0gaXQgYm9vdHMgdGhlIHBhZ2UsIHBpY2tzIHRocmVlIGZpbGVzIGFuZCByZW1vdmVzIHR3byByb3dzOyBhIDUgcyBkZWZhdWx0IGlzIHRvbyBzaG9ydC4KLy8gUnVuOiBub2RlIHRlc3RzL3JvdW5kTlVNLXJlbW92aW5nLWEtcXVldWUtcm93LXNheXMtc28uYnJvd3Nlci5janMKLy8gUm91bmQgTlVNICh3MTYpOiByZW1vdmluZyBhIHF1ZXVlIHJvdyBhbm5vdW5jZWQgaXRzZWxmIG9ubHkgd2hlbiB0aGUgcm93IHdhcyB0aGUgZmlsZSB0aGF0IHdhcyBvcGVuIC0gdGhlIG90aGVyIHJvd3Mgd2VudAovLyBzaWxlbnRseSwgYW5kIEJhY2tzcGFjZSByZW1vdmVkIGEgcm93IHdoaWxlIHRoZSByb3cgYnV0dG9uIGFkdmVydGlzZWQgb25seSBEZWxldGUsIHNvIGEgc2NyZWVuIHJlYWRlciB1c2VyIGhlYXJkIG5vdGhpbmcKLy8gYW5kIGhhZCBubyBpZGVhIHRoZSBrZXkgd2FzIHRoZWlycyB0byBwcmVzcy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IGZpeHR1cmUgPSByZXF1aXJlKCcuL3JvdW5kNTQ4LXZpZGVvLWZpeHR1cmUuY2pzJyk7CgpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgY29uc3QgYmFzZSA9IGZpeHR1cmUoKTsKICBjb25zdCBtayA9IChuYW1lKSA9PiAoeyBuYW1lLCBtaW1lVHlwZTogYmFzZS5taW1lVHlwZSwgYnVmZmVyOiBiYXNlLmJ1ZmZlciB9KTsKCiAgY29uc3Qgcm93cyA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI2xwUXVldWUgbGknKS5sZW5ndGgpOwogIC8vIG9ubHkgcmVnaW9ucyBhIHBlcnNvbiBjYW4gc2VlOiBhIG1lc3NhZ2Ugd3JpdHRlbiBpbnRvIGEgaGlkZGVuIHJlZ2lvbiBpcyBub3QgYW4gYW5ub3VuY2VtZW50CiAgY29uc3Qgc2FpZCA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCdbYXJpYS1saXZlPSJwb2xpdGUiXSxbYXJpYS1saXZlPSJhc3NlcnRpdmUiXSxbcm9sZT0ic3RhdHVzIl0sW3JvbGU9ImFsZXJ0Il0nKSkKICAgIC5maWx0ZXIoKGUpID0+IHsgY29uc3QgciA9IGUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7IHJldHVybiByLndpZHRoID4gMCAmJiByLmhlaWdodCA+IDAgJiYgZ2V0Q29tcHV0ZWRTdHlsZShlKS52aXNpYmlsaXR5ICE9PSAnaGlkZGVuJzsgfSkKICAgIC5tYXAoKGUpID0+IChlLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkucmVwbGFjZSgvXHMrL2csICcgJykpLmZpbHRlcihCb29sZWFuKS5qb2luKCcgfCAnKSk7CgogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBwLmxvY2F0b3IoJyNscEZpbGUnKS5zZXRJbnB1dEZpbGVzKFttaygnYS5tcDQnKSwgbWsoJ2IubXA0JyksIG1rKCdjLm1wNCcpXSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93LmxwVmlkZW8gJiYgbHBWaWRlby5yZWFkeVN0YXRlID49IDIsIG51bGwsIHsgdGltZW91dDogNjAwMDAgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI2xwUXVldWUgbGknKS5sZW5ndGggPT09IDMsIG51bGwsIHsgdGltZW91dDogMTUwMDAgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg2MDApOwoKICAvLyB0aGUgcm93IGJ1dHRvbiBuYW1lcyB0aGUga2V5cyB0aGF0IHJlbW92ZSBpdCwgYW5kIGJvdGggb2YgdGhlbSBhcmUgaXRzIG93bgogIGNvbnN0IGtleXMgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGIgPSBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjbHBRdWV1ZSBsaSBidXR0b25bZGF0YS1maWxlLWluZGV4XScpWzFdOwogICAgcmV0dXJuIGIgPyAoYi5nZXRBdHRyaWJ1dGUoJ2FyaWEta2V5c2hvcnRjdXRzJykgfHwgJycpIDogJyc7CiAgfSk7CiAgYXNzZXJ0Lm1hdGNoKGtleXMsIC9EZWxldGUvLCAndGhlIHJvdyBidXR0b24gbmFtZXMgRGVsZXRlIGFzIGl0cyBzaG9ydGN1dCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShrZXlzKSk7CiAgYXNzZXJ0Lm1hdGNoKGtleXMsIC9CYWNrc3BhY2UvLCAnYW5kIEJhY2tzcGFjZSwgd2hpY2ggcmVtb3ZlcyB0aGUgcm93IHRvbywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShrZXlzKSk7CgogIC8vIHJlbW92aW5nIGEgcm93IHRoYXQgaXMgbm90IHRoZSBvcGVuIGZpbGUgc2F5cyBzbwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBiID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI2xwUXVldWUgbGkgYnV0dG9uW2RhdGEtZmlsZS1pbmRleF0nKVsxXTsgYi5mb2N1cygpOyB9KTsKICBhd2FpdCBwLmtleWJvYXJkLnByZXNzKCdEZWxldGUnKTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjbHBRdWV1ZSBsaScpLmxlbmd0aCA9PT0gMiwgbnVsbCwgeyB0aW1lb3V0OiA4MDAwIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNTAwKTsKICBjb25zdCBhZnRlckRlbGV0ZSA9IGF3YWl0IHNhaWQoKTsKICBhc3NlcnQubWF0Y2goYWZ0ZXJEZWxldGUsIC9SZW1vdmVkIGJcLm1wNCBmcm9tIHRoZSBzZWxlY3Rpb24vLCAncmVtb3ZpbmcgYSByb3cgc2F5cyB3aGljaCByb3cgd2VudCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlckRlbGV0ZS5zbGljZSgwLCAzMDApKSk7CgogIC8vIGFuZCBzbyBkb2VzIEJhY2tzcGFjZSwgd2hpY2ggaXMgdGhlIHNhbWUgcmVtb3ZhbAogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBiID0gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI2xwUXVldWUgbGkgYnV0dG9uW2RhdGEtZmlsZS1pbmRleF0nKVsxXTsgYi5mb2N1cygpOyB9KTsKICBhd2FpdCBwLmtleWJvYXJkLnByZXNzKCdCYWNrc3BhY2UnKTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiBkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjbHBRdWV1ZSBsaScpLmxlbmd0aCA9PT0gMSwgbnVsbCwgeyB0aW1lb3V0OiA4MDAwIH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNTAwKTsKICBjb25zdCBhZnRlckJhY2tzcGFjZSA9IGF3YWl0IHNhaWQoKTsKICBhc3NlcnQubWF0Y2goYWZ0ZXJCYWNrc3BhY2UsIC9SZW1vdmVkIGNcLm1wNCBmcm9tIHRoZSBzZWxlY3Rpb24vLCAnQmFja3NwYWNlIHJlbW92aW5nIGEgcm93IHNheXMgd2hpY2ggcm93IHdlbnQsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXJCYWNrc3BhY2Uuc2xpY2UoMCwgMzAwKSkpOwoKICBjb25zb2xlLmxvZygnUEFTUyByb3VuZE5VTTogcmVtb3ZpbmcgYSBxdWV1ZSByb3cgYW5ub3VuY2VzIHRoZSByb3cgaXQgcmVtb3ZlZCwgYW5kIHRoZSByb3cgbmFtZXMgRGVsZXRlIGFuZCBCYWNrc3BhY2UnKTsKfSk7Cg=="
open(path, "w", encoding="utf-8").write(base64.b64decode(PAYLOAD).decode("utf-8").replace("NUM", num))
print("prep: wrote " + path)
PYGUARD
node scripts/vp-relink.cjs "$OLD3" >/dev/null
node scripts/vp-relink.cjs "$OLD1" >/dev/null
NEW3=$(grep -o 'app-3\.[a-f0-9]*\.js' index.html | head -1)
NEW1=$(grep -o 'app-1\.[a-f0-9]*\.js' index.html | head -1)
BASE=$(git rev-parse HEAD)
python3 scripts/mkpatch.py "/tmp/module-$N-queue.py" "$BASE" index.html "$NEW1" "$NEW3" scripts/bundles.manifest "$GUARD" "scripts/round-$N-queue-prep.sh" >/dev/null
python3 - "$N" "$OLD1" "$SHA1_OLD" "$OLD3" "$SHA3_OLD" "$BASE" <<'PY'
import subprocess, sys
num, old1, sha1, old3, sha3, base = sys.argv[1:7]
mod = '/tmp/module-%s-queue.py' % num
text = open(mod, encoding='utf-8').read()
used = [int(l.split('_')[1].split(' ')[0]) for l in text.splitlines() if l.startswith('WHOLEFILE_')]
k = (max(used) + 1) if used else 0
add = ''
for name, sha in ((old1, sha1), (old3, sha3)):
    add += 'WHOLEFILE_%d = "%s %s absent"\n' % (k, name, sha)
    k += 1
nsha = subprocess.run(['git', 'show', base + ':rounds/NUMBERS.md'], capture_output=True).stdout
import hashlib
add += 'BASEFILE_9 = "rounds/NUMBERS.md %s"\n' % hashlib.sha256(nsha).hexdigest()
open(mod, 'a', encoding='utf-8').write('\n' + add)
print('prep: declared the two old bundles absent in the module')
PY
echo "base $BASE"
echo "files index.html $NEW1 $NEW3 scripts/bundles.manifest $GUARD scripts/round-$N-queue-prep.sh"
echo "delete $OLD1"
echo "delete $OLD3"
echo "patch /tmp/module-$N-queue.py"
