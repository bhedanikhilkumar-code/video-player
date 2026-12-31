#!/bin/sh
# Round <N> (w16): the select panel's three notes say how many videos, and a move says which list they went to.
# Idempotent; reads VP_NUM for the round number.
set -e
cd "${VP_REPO:-$PWD}"
N="${VP_NUM:?set VP_NUM}"
GUARD="tests/round$N-select-panel-notes-say-what-they-moved.browser.cjs"
[ -f "scripts/round-$N-select-notes-prep.sh" ] || cp "$0" "scripts/round-$N-select-notes-prep.sh"
if [ -n "${VP_BASE:-}" ]; then git reset --hard --quiet "$VP_BASE"; fi
python3 - "$N" <<'PY'
import hashlib, os, re, sys
num = sys.argv[1]
html = open('index.html', encoding='utf-8').read()
m = re.search(r'app-1\.([0-9a-f]{10})\.js', html)
if not m:
    raise SystemExit('prep: index.html names no app-1 bundle')
old = 'app-1.' + m.group(1) + '.js'
if not os.path.exists(old):
    raise SystemExit('prep: ' + old + ' is not in the tree')
src = open(old, encoding='utf-8', newline='').read()
def sweep(named):
    for f in sorted(os.listdir('.')):
        if not re.match(r'app-1\.[0-9a-f]{10}\.js$', f) or f == named:
            continue
        os.remove(f)
        print('prep: removed stray ' + f)

if 'Moved {n} to Watch later' in src:
    sweep(old)
    print('prep: the select notes already say what they moved')
    raise SystemExit(0)

def once(text, before, after, label):
    n = text.count(before)
    if n != 1:
        raise SystemExit('prep: REFUSED - ' + label + ' matched ' + str(n) + ' time(s), not once')
    return text.replace(before, after, 1)

# 1. Add to queue: the count dangled after the destination ("Added to the queue 1").
src = once(src,
    ': T("Added to the queue") + " " + n, function () { vpUndoAddPEND(addedPEND4);',
    ': T("Added to the queue") + ": " + (n === 1 ? T("1 video") : T("{n} videos").replace("{n}", String(n))), function () { vpUndoAddPEND(addedPEND4);',
    'the add-to-queue note')

# 2. Remove: "Removed 1" named no noun.
src = once(src,
    'toastUndo(T("Removed") + " " + n, function () { restore(s); }, T("Restored the selection"));',
    'toastUndo(T("Removed") + ": " + (n === 1 ? T("1 video") : T("{n} videos").replace("{n}", String(n))), function () { restore(s); }, T("Restored the selection"));',
    'the remove note')

# 3. Move: "Moved 2" named neither the videos nor the list they landed in.
src = once(src,
    'var movedTxt9319 = moved ? T("Moved {n}").replace("{n}", moved) :',
    'var movedTxt9319 = moved ? T(to === "later" ? "Moved {n} to Watch later" : "Moved {n} to favourites").replace("{n}", moved === 1 ? T("1 video") : T("{n} videos").replace("{n}", String(moved))) :',
    'the move note')

# 4. The two sentences a move can say, in the app's own words for the lists.
src = once(src,
    '"Moved {n}": ["\u0932\u0947 \u0917\u090f: {n}", "\u0a96\u0ab8\u0ac7\u0aa1\u0acd\u0aaf\u0abe: {n}"],',
    '"Moved {n}": ["\u0932\u0947 \u0917\u090f: {n}", "\u0a96\u0ab8\u0ac7\u0aa1\u0acd\u0aaf\u0abe: {n}"],\n'
    '    "Moved {n} to Watch later": ["{n} \u092c\u093e\u0926 \u092e\u0947\u0902 \u0926\u0947\u0916\u0947\u0902 \u092e\u0947\u0902 \u0932\u0947 \u0917\u090f", "{n} \u0aaa\u0a9b\u0ac0 \u0a9c\u0ac1\u0a93\u0aae\u0abe\u0a82 \u0a96\u0ab8\u0ac7\u0aa1\u0acd\u0aaf\u0abe"],\n'
    '    "Moved {n} to favourites": ["{n} \u092a\u0938\u0902\u0926\u0940\u0926\u093e \u092e\u0947\u0902 \u0932\u0947 \u0917\u090f", "{n} \u0aae\u0aa8\u0aaa\u0ab8\u0a82\u0aa6\u0aae\u0abe\u0a82 \u0a96\u0ab8\u0ac7\u0aa1\u0acd\u0aaf\u0abe"],',
    'the move sentence translations')

data = src.encode('utf-8')
new = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
if new != old:
    open(new, 'wb').write(data)
    os.remove(old)
    html = html.replace(old, new, 1)
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
    man = open('scripts/bundles.manifest', encoding='utf-8').read()
    man = re.sub(r'^app-1\.[0-9a-f]{10}\.js [0-9a-f]{10}$',
                 new + ' ' + new.split('.')[1], man, count=1, flags=re.M)
    open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(man)
sweep(new)
print('prep: ' + old + ' -> ' + new)
print('prep: the select panel says how many videos, and a move names the list')
PY
if [ ! -f "$GUARD" ]; then
python3 - "$N" "$GUARD" <<'PYG'
import base64, sys
num, path = sys.argv[1], sys.argv[2]
PAYLOAD = "Ly8gR1VBUkQtQlVER0VUOiAxMjAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlIHRocmVlIHRpbWVzIChvbmUgcGVyIG5vdGUpLCBzZWVkcyBhIHNtYWxsIGxpYnJhcnkgZWFjaCB0aW1lLCBhbmQgcmVhZHMgd2hhdCBlYWNoCi8vIG9mIHRoZSBzZWxlY3QgcGFuZWwncyB0aHJlZSBub3RlcyBzYXlzLiBNZWFzdXJlZCBvbiB0aGUgYmFzZTogIkFkZGVkIHRvIHRoZSBxdWV1ZSAxIiwgIk1vdmVkIDEiLCAiUmVtb3ZlZCAxIiAtIGEgYmFyZQovLyBudW1iZXIgd2l0aCBubyBub3VuIGFuZCwgZm9yIGEgbW92ZSwgbm8gd29yZCBmb3Igd2hlcmUgdGhlIHZpZGVvcyB3ZW50LgovLyBSdW46IG5vZGUgdGVzdHMvcm91bmROVU0tc2VsZWN0LXBhbmVsLW5vdGVzLXNheS13aGF0LXRoZXktbW92ZWQuYnJvd3Nlci5janMKLy8gUm91bmQgTlVNICh3MTYpOiB0aGUgc2VsZWN0IHBhbmVsJ3Mgbm90ZXMgc2FpZCBhIG51bWJlciBhbmQgbm90aGluZyBlbHNlLiBBIHNjcmVlbiByZWFkZXIgdXNlciB3aG8gdGlja2VkIHR3byBmYXZvdXJpdGVzCi8vIGFuZCBwcmVzc2VkIE1vdmUgdG8gdGhlIG90aGVyIGxpc3QgaGVhcmQgIk1vdmVkIDIgLSBwcmVzcyBBbHQrWiB0byB1bmRvLiIsIHdoaWNoIG5hbWVzIG5laXRoZXIgdGhlIHZpZGVvcyBub3IgdGhlIGxpc3QKLy8gdGhleSBsYW5kZWQgaW47IEFkZCB0byBxdWV1ZSByZWFkICJBZGRlZCB0byB0aGUgcXVldWUgMSIsIGEgZGFuZ2xpbmcgY291bnQgYWZ0ZXIgdGhlIGRlc3RpbmF0aW9uLiBFYWNoIG5vdGUgbm93IHNheXMgaG93Ci8vIG1hbnkgdmlkZW9zLCB3aGF0IGhhcHBlbmVkIHRvIHRoZW0sIGFuZCAoZm9yIGEgbW92ZSkgd2hpY2ggbGlzdCB0aGV5IHdlbnQgdG8sIGFuZCBrZWVwcyB0aGUgdW5kbyBrZXkgaXQgcHJvbWlzZWQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwoKcHJvY2Vzcy5jaGRpcihfX2Rpcm5hbWUgKyAnLy4uJyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBjb25zdCBzZWVkID0gYXN5bmMgKCkgPT4gewogICAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICAgIGNvbnN0IG1rID0gKHQsIGlkKSA9PiAoeyBpZCwgdGl0bGU6IHQsIHRzOiBEYXRlLm5vdygpIH0pOwogICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbGlicmFyeS52MScsIEpTT04uc3RyaW5naWZ5KHsKICAgICAgICBxdWV1ZTogW21rKCdRdWV1ZSBPbmUnLCAnYWFhYWFhYWFhYTEnKV0sCiAgICAgICAgZmF2czogW21rKCdGYXYgT25lJywgJ2JiYmJiYmJiYmIxJyksIG1rKCdGYXYgVHdvJywgJ2JiYmJiYmJiYmIyJyksIG1rKCdGYXYgVGhyZWUnLCAnYmJiYmJiYmJiYjMnKV0sCiAgICAgICAgbGF0ZXI6IFttaygnTGF0ZXIgT25lJywgJ2NjY2NjY2NjY2MxJyldLAogICAgICAgIGhpc3Q6IFtdLAogICAgICB9KSk7CiAgICB9KTsKICAgIGF3YWl0IGJvb3QoKTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTIwMCk7CiAgfTsKCiAgY29uc3QgbGlzdGVuID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICB3aW5kb3cuX19oZWFyZCA9IFtdOwogICAgaWYgKHdpbmRvdy5fX21vVykgd2luZG93Ll9fbW9XLmRpc2Nvbm5lY3QoKTsKICAgIHdpbmRvdy5fX21vVyA9IG5ldyBNdXRhdGlvbk9ic2VydmVyKChtcykgPT4gewogICAgICBtcy5mb3JFYWNoKChtKSA9PiB7CiAgICAgICAgY29uc3QgaG9zdCA9IChtLnRhcmdldC5ub2RlVHlwZSA9PT0gMyA/IG0udGFyZ2V0LnBhcmVudEVsZW1lbnQgOiBtLnRhcmdldCk7CiAgICAgICAgaWYgKCFob3N0KSByZXR1cm47CiAgICAgICAgY29uc3Qgcm9vdCA9IGhvc3QuY2xvc2VzdCgnW2FyaWEtbGl2ZV0sW3JvbGU9InN0YXR1cyJdLFtyb2xlPSJhbGVydCJdJyk7CiAgICAgICAgaWYgKCFyb290KSByZXR1cm47CiAgICAgICAgY29uc3QgbGl2ZSA9IChyb290LmdldEF0dHJpYnV0ZSgnYXJpYS1saXZlJykgfHwgJycpLnRvTG93ZXJDYXNlKCk7CiAgICAgICAgY29uc3Qgcm9sZSA9IChyb290LmdldEF0dHJpYnV0ZSgncm9sZScpIHx8ICcnKS50b0xvd2VyQ2FzZSgpOwogICAgICAgIGNvbnN0IGxpdmVpc2ggPSBsaXZlID09PSAncG9saXRlJyB8fCBsaXZlID09PSAnYXNzZXJ0aXZlJyB8fCAoKHJvbGUgPT09ICdzdGF0dXMnIHx8IHJvbGUgPT09ICdhbGVydCcpICYmIGxpdmUgIT09ICdvZmYnKTsKICAgICAgICBpZiAoIWxpdmVpc2gpIHJldHVybjsKICAgICAgICBjb25zdCByID0gcm9vdC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTsKICAgICAgICBpZiAoIShyLndpZHRoID4gMCAmJiByLmhlaWdodCA+IDApKSByZXR1cm47CiAgICAgICAgY29uc3QgdCA9IChyb290LnRleHRDb250ZW50IHx8ICcnKS50cmltKCkucmVwbGFjZSgvXHMrL2csICcgJykuc2xpY2UoMCwgMTIwKTsKICAgICAgICBpZiAodCkgd2luZG93Ll9faGVhcmQucHVzaCh0KTsKICAgICAgfSk7CiAgICB9KTsKICAgIEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnW2FyaWEtbGl2ZV0sW3JvbGU9InN0YXR1cyJdLFtyb2xlPSJhbGVydCJdJykpLmZvckVhY2goKGUpID0+IHdpbmRvdy5fX21vVy5vYnNlcnZlKGUsIHsgY2hpbGRMaXN0OiB0cnVlLCBzdWJ0cmVlOiB0cnVlLCBjaGFyYWN0ZXJEYXRhOiB0cnVlIH0pKTsKICB9KTsKICBjb25zdCBoZWFyZCA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gQXJyYXkuZnJvbShuZXcgU2V0KHdpbmRvdy5fX2hlYXJkKSkpOwoKICAvLyBvcGVuIHRoZSBzZWxlY3QgcGFuZWwgb24gRmF2b3VyaXRlcyBhbmQgdGljayB0aGUgZmlyc3QgbiByb3dzCiAgY29uc3QgdGljayA9IGFzeW5jIChuKSA9PiB7CiAgICBhd2FpdCBwLmxvY2F0b3IoJ1tkYXRhLXNjb3BlPSJmYXZzIl0nKS5jbGljaygpOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg2MDApOwogICAgYXdhaXQgcC5sb2NhdG9yKCcjc2VsQnRuJykuY2xpY2soKTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTIwMCk7CiAgICBmb3IgKGxldCBpID0gMDsgaSA8IG47IGkrKykgeyBhd2FpdCBwLmxvY2F0b3IoJy5zZWwtY2InKS5udGgoaSkuY2hlY2soKTsgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgyNTApOyB9CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDYwMCk7CiAgICBhd2FpdCBsaXN0ZW4oKTsKICB9OwogIGNvbnN0IG5vdGUgPSBhc3luYyAoKSA9PiAoYXdhaXQgaGVhcmQoKSkuZmluZCgodCkgPT4gL3VuZG8vaS50ZXN0KHQpKSB8fCAnJzsKCiAgLy8gLS0tLS0tLS0tLSAxLiBBZGQgdG8gcXVldWUgLS0tLS0tLS0tLQogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBzZWVkKCk7CiAgYXdhaXQgdGljaygxKTsKICBhd2FpdCBwLmxvY2F0b3IoJyNzZWxRdWV1ZScpLmNsaWNrKCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICBjb25zdCBhZGROb3RlID0gYXdhaXQgbm90ZSgpOwogIGFzc2VydC5tYXRjaChhZGROb3RlLCAvQWRkZWQgdG8gdGhlIHF1ZXVlOiAxIHZpZGVvLywgJ3RoZSBub3RlIHNheXMgaG93IG1hbnkgdmlkZW9zIHdlbnQgaW50byB0aGUgcXVldWUsIG5vdCBhIG51bWJlciBkYW5nbGluZyBhZnRlciB0aGUgZGVzdGluYXRpb24gLSBoZWFyZCAnICsgSlNPTi5zdHJpbmdpZnkoYWRkTm90ZSkpOwogIGFzc2VydC5tYXRjaChhZGROb3RlLCAvQWx0XCtaIHRvIHVuZG8vLCAnYW5kIGl0IHN0aWxsIHByb21pc2VzIHRoZSB1bmRvIGtleSwgaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KGFkZE5vdGUpKTsKCiAgLy8gLS0tLS0tLS0tLSAyLiBNb3ZlIHRvIHRoZSBvdGhlciBsaXN0LCB0d28gcm93cyAtLS0tLS0tLS0tCiAgYXdhaXQgc2VlZCgpOwogIGF3YWl0IHRpY2soMik7CiAgYXdhaXQgcC5sb2NhdG9yKCcjc2VsTW92ZScpLmNsaWNrKCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICBjb25zdCBtb3ZlTm90ZSA9IGF3YWl0IG5vdGUoKTsKICBhc3NlcnQubWF0Y2gobW92ZU5vdGUsIC9cYk1vdmVkIDIgdmlkZW9zIHRvIFdhdGNoIGxhdGVyXGIvLCAndGhlIG1vdmUgbmFtZXMgdGhlIHZpZGVvcyBhbmQgdGhlIGxpc3QgdGhleSB3ZW50IHRvIC0gaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KG1vdmVOb3RlKSk7CiAgYXNzZXJ0Lm1hdGNoKG1vdmVOb3RlLCAvQWx0XCtaIHRvIHVuZG8vLCAnYW5kIGl0IHN0aWxsIHByb21pc2VzIHRoZSB1bmRvIGtleSwgaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KG1vdmVOb3RlKSk7CgogIC8vIC0tLS0tLS0tLS0gMy4gUmVtb3ZlLCBvbmUgcm93IC0tLS0tLS0tLS0KICBhd2FpdCBzZWVkKCk7CiAgYXdhaXQgdGljaygxKTsKICBhd2FpdCBwLmxvY2F0b3IoJyNzZWxSZW1vdmUnKS5jbGljaygpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTUwMCk7CiAgY29uc3QgcmVtb3ZlTm90ZSA9IGF3YWl0IG5vdGUoKTsKICBhc3NlcnQubWF0Y2gocmVtb3ZlTm90ZSwgL1JlbW92ZWQ6IDEgdmlkZW8vLCAndGhlIHJlbW92YWwgbmFtZXMgd2hhdCBpdCByZW1vdmVkLCBub3QgYSBiYXJlIGNvdW50IC0gaGVhcmQgJyArIEpTT04uc3RyaW5naWZ5KHJlbW92ZU5vdGUpKTsKICBhc3NlcnQubWF0Y2gocmVtb3ZlTm90ZSwgL0FsdFwrWiB0byB1bmRvLywgJ2FuZCBpdCBzdGlsbCBwcm9taXNlcyB0aGUgdW5kbyBrZXksIGhlYXJkICcgKyBKU09OLnN0cmluZ2lmeShyZW1vdmVOb3RlKSk7CgogIGNvbnNvbGUubG9nKCdQQVNTIHJvdW5kTlVNOiB0aGUgc2VsZWN0IHBhbmVsIHNheXMgaG93IG1hbnkgdmlkZW9zIGl0IG1vdmVkLCBhZGRlZCBvciByZW1vdmVkLCBuYW1lcyB0aGUgbGlzdCBhIG1vdmUgbGFuZGVkIGluLCBhbmQga2VlcHMgdGhlIHVuZG8ga2V5Jyk7Cn0pOwo="
open(path, "w", encoding="utf-8").write(base64.b64decode(PAYLOAD).decode("utf-8").replace("NUM", num))
print("prep: wrote " + path)
PYG
fi
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
OLDB=$(python3 -c "import re,subprocess;n=re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0);print(' '.join([f for f in subprocess.run(['git','ls-files','app-1.*.js'],capture_output=True,text=True).stdout.split() if f!=n]))")
python3 scripts/mkpatch.py "/tmp/module-$N-select-notes.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "scripts/round-$N-select-notes-prep.sh" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-select-notes.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD scripts/round-$N-select-notes-prep.sh"
for d in $OLDB; do echo "delete $d"; done
echo "patch /tmp/module-$N-select-notes.py"
