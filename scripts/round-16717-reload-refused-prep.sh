#!/bin/sh
# Round 16717 (downloader): a reloaded page does not claim to be finishing a download the server has already refused.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=16717
GUARD="tests/round$N-a-reload-does-not-finish-a-refused-download.browser.cjs"
PREP="scripts/round-$N-reload-refused-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
if [ -n "${VP_BASE:-}" ]; then git reset --hard --quiet "$VP_BASE"; fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
OLDB=$(git ls-files 'app-2.*.js')
python3 - "$N" <<'PYKQ'
import hashlib, os, re, sys
num = sys.argv[1]
html = open('index.html', encoding='utf-8').read()
m = re.search(r'app-2\.([0-9a-f]{10})\.js', html)
if not m:
    raise SystemExit('prep: index.html names no app-2 bundle')
old = 'app-2.' + m.group(1) + '.js'
src = open(old, encoding='utf-8', newline='').read()
def sweep(named):
    for f in sorted(os.listdir('.')):
        if not re.match(r'app-2\.[0-9a-f]{10}\.js$', f) or f == named:
            continue
        os.remove(f); print('prep: removed stray ' + f)
if 'reloadRefused16717' in src:
    sweep(old); print('prep: the reload already refuses a download the server refused'); raise SystemExit(0)
def once(text, before, after, label):
    n = text.count(before)
    if n != 1:
        raise SystemExit('prep: REFUSED - ' + label + ' matched ' + str(n) + ' time(s), not once')
    return text.replace(before, after, 1)

src = once(src,
  '        if (s.status === "error") return dlTaskLost13970(rec, "stalled");',
  '        if (s.status === "error") return dlTaskLost13970(rec, "stalled");\n'
  '        /* Round 16717 (downloader): reloadRefused16717 - an answer that carries the server\'s own error code is an answer,\n'
  '           and it is not a task still running. Measured: a task whose poll answered HTTP 400 {code:"server_error"} every time\n'
  '           came back as a plain answer with no status, so the resume loop read it as zero progress and repainted "Finishing\n'
  '           the download you started before the page reloaded... 0%" every 1.5 s for as long as the page was open - beside a\n'
  '           queue row that named the same failure. */\n'
  '        if (!s.status && s.code) return dlTaskLost13970(rec, "stalled");',
  'the resume poll answer')

data = src.encode('utf-8')
new = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
if new != old:
    open(new, 'wb').write(data)
    os.remove(old)
    html = html.replace(old, new, 1)
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
    man = open('scripts/bundles.manifest', encoding='utf-8').read()
    man = re.sub(r'^app-2\.[0-9a-f]{10}\.js [0-9a-f]{10}$', new + ' ' + new.split('.')[1], man, count=1, flags=re.M)
    open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(man)
sweep(new)
print('prep: ' + old + ' -> ' + new)
print('prep: a reloaded page does not finish a download the server refused')
PYKQ
if [ ! -f "$GUARD" ]; then
python3 - "$GUARD" <<'PYGQ'
import base64, sys
open(sys.argv[1], 'w', encoding='utf-8').write(base64.b64decode("""Ly8gR1VBUkQtQlVER0VUOiAxMjAgcyAtIG9uZSBib290IGFuZCBvbmUgcmVsb2FkOiBhIHF1ZXVlIHJvdyB3aG9zZSB0YXNrIGFuc3dlcnMgYW4gZXJyb3Is
IHRoZW4gd2hhdCB0aGUgY2FyZCBzYXlzIGFmdGVyIGEgcmVsb2FkLgovLyBSb3VuZCAxNjcxNyAoZG93bmxvYWRlcik6IGEgcmVsb2FkZWQgcGFnZSBkb2Vz
IG5vdCBjbGFpbSB0byBiZSBmaW5pc2hpbmcgYSBkb3dubG9hZCB0aGUgc2VydmVyIGhhcyBhbHJlYWR5IHJlZnVzZWQuCmNvbnN0IGFzc2VydCA9IHJlcXVp
cmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwoKcmVxdWlyZShfX2Rpcm5hbWUgKyAnL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9
KSA9PiB7CiAgY29uc3QgQVBJID0gJ2h0dHBzOi8vdnAtZG93bmxvYWRlci5vbnJlbmRlci5jb20nOwogIGNvbnN0IElORk8gPSB7IHN0YXR1czogJ2RvbmUn
LCByZXN1bHQ6IHsgdGl0bGU6ICdDbGlwIFgnLCBkdXJhdGlvbjogMzAsIHVwbG9hZGVyOiAneCcsIHNpdGU6ICdGaXh0dXJlJywgZm9ybWF0czogW3sgaWQ6
ICdiZXN0JywgZXh0OiAnbXA0Jywga2luZDogJ3ZpZGVvK2F1ZGlvJywgaGVpZ2h0OiA3MjAsIHdpZHRoOiAxMjgwLCBmcHM6IDMwLCB0YnI6IDkwMCwgc2l6
ZTogNDAwMDAwMCwgbm90ZTogJzcyMHAnLCBwcm90b2NvbDogJ2h0dHBzJyB9XSwgc3VidGl0bGVzOiB7fSB9IH07CiAgbGV0IHBvbGxzID0gMDsKICBhd2Fp
dCBwLnJvdXRlKEFQSSArICcvKionLCBhc3luYyByb3V0ZSA9PiB7CiAgICBjb25zdCByZXEgPSByb3V0ZS5yZXF1ZXN0KCksIHVybCA9IHJlcS51cmwoKSwg
bWV0aG9kID0gcmVxLm1ldGhvZCgpOwogICAgaWYgKG1ldGhvZCA9PT0gJ1BPU1QnICYmIHVybC5lbmRzV2l0aCgnL3Rhc2tzJykpIHsKICAgICAgbGV0IGIg
PSB7fTsgdHJ5IHsgYiA9IEpTT04ucGFyc2UocmVxLnBvc3REYXRhKCkgfHwgJ3t9Jyk7IH0gY2F0Y2ggKGUpIHt9CiAgICAgIHJldHVybiByb3V0ZS5mdWxm
aWxsKHsgc3RhdHVzOiAyMDAsIGNvbnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbicsIGJvZHk6IEpTT04uc3RyaW5naWZ5KHsgaWQ6IGIudHlwZSA9PT0g
J2luZm8nID8gJ2luZm8tMScgOiAnZGwtMScgfSkgfSk7CiAgICB9CiAgICBpZiAoL1wvdGFza3NcL2luZm8tMSQvLnRlc3QodXJsKSkgcmV0dXJuIHJvdXRl
LmZ1bGZpbGwoeyBzdGF0dXM6IDIwMCwgY29udGVudFR5cGU6ICdhcHBsaWNhdGlvbi9qc29uJywgYm9keTogSlNPTi5zdHJpbmdpZnkoSU5GTykgfSk7CiAg
ICBpZiAoL1wvdGFza3NcL2RsLTEkLy50ZXN0KHVybCkpIHsgcG9sbHMrKzsgcmV0dXJuIHJvdXRlLmZ1bGZpbGwoeyBzdGF0dXM6IDQwMCwgY29udGVudFR5
cGU6ICdhcHBsaWNhdGlvbi9qc29uJywgYm9keTogSlNPTi5zdHJpbmdpZnkoeyBjb2RlOiAnc2VydmVyX2Vycm9yJywgbWVzc2FnZTogJ3RoZSBzZXJ2ZXIg
Y291bGQgbm90IG1ha2UgdGhhdCBmaWxlJyB9KSB9KTsgfQogICAgcmV0dXJuIHJvdXRlLmZ1bGZpbGwoeyBzdGF0dXM6IDIwMCwgY29udGVudFR5cGU6ICdh
cHBsaWNhdGlvbi9qc29uJywgYm9keTogJ1tdJyB9KTsKICB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg4MDApOwogIGNv
bnN0IHJvdyA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjZGxRIGxpJykpLm1hcChsaSA9
PiAobGkudGV4dENvbnRlbnQgfHwgJycpLnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKSkuam9pbignIHx8ICcpKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgp
ID0+IHsgaWYgKHdpbmRvdy52cEV4cGFuZFNlY3Rpb24pIHdpbmRvdy52cEV4cGFuZFNlY3Rpb24oJ2RsJyk7IH0pOwogIGF3YWl0IHAubG9jYXRvcignI2Rs
VXJsJykuZmlsbCgnaHR0cHM6Ly92aW1lby5jb20vMTExMTExMTExJyk7CiAgYXdhaXQgcC5sb2NhdG9yKCcjZGxJbmZvQnRuJykuY2xpY2soKTsKICBhd2Fp
dCBwLndhaXRGb3JUaW1lb3V0KDE1MDApOwogIGF3YWl0IHAubG9jYXRvcignI2RsUVZpZGVvQnRuJykuY2xpY2soeyBmb3JjZTogdHJ1ZSB9KTsKCiAgLy8g
dGhlIHNlcnZlciBhbnN3ZXJzIGV2ZXJ5IHBvbGwgd2l0aCBhbiBlcnJvcjsgdGhlIHJvdyBtdXN0IHN0b3AgcHJvbWlzaW5nIGEgd2FraW5nIHNlcnZlciBh
bmQgbmFtZSB0aGUgZmFpbHVyZQogIGNvbnN0IHNlZW4gPSBbXTsKICBsZXQgZmFpbGVkTmFtZWQgPSBmYWxzZTsKICBmb3IgKGxldCBpID0gMDsgaSA8IDE2
OyBpKyspIHsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMjAwMCk7CiAgICBjb25zdCB0ID0gYXdhaXQgcm93KCk7CiAgICBpZiAoc2VlbltzZWVuLmxl
bmd0aCAtIDFdICE9PSB0KSBzZWVuLnB1c2godCk7CiAgICBpZiAocG9sbHMgPj0gMSAmJiAvZXJyb3J8ZmFpbGVkfGNvdWxkIG5vdHxkaWQgbm90fFRyeSBh
Z2Fpbi9pLnRlc3QodCkpIHsgZmFpbGVkTmFtZWQgPSB0cnVlOyBicmVhazsgfQogIH0KICBjb25zb2xlLmxvZygncm93IGxpbmVzICcgKyBKU09OLnN0cmlu
Z2lmeShzZWVuKSArICcgcG9sbHM9JyArIHBvbGxzKTsKICAvLyBUaGUgcG9sbCBoYXMgdG8gaGFwcGVuIGF0IGFsbDsgYSBzZXJ2ZXIgdGhhdCBhbnN3ZXJz
IGFuIGVycm9yIGVuZHMgaXQgdGhlcmUsIHdoaWNoIGlzIHRoZSBwb2ludCBvZiB0aGUgcm91bmQuCiAgYXNzZXJ0Lm9rKHBvbGxzID49IDEsICd0aGUgcm93
IHBvbGxlZCB0aGUgdGFzazogJyArIHBvbGxzKTsKICBjb25zdCBwcm9taXNlID0gc2Vlbi5zbGljZSgtMSlbMF0gfHwgJyc7CiAgYXNzZXJ0LmVxdWFsKC9X
YWtpbmcgdXAgdGhlIGZyZWUgc2VydmVyLy50ZXN0KHByb21pc2UpLCBmYWxzZSwgJ2Egcm93IHdob3NlIHRhc2sgYW5zd2VyZWQgYW4gZXJyb3IgZG9lcyBu
b3QgcHJvbWlzZSBhIHdha2luZyBzZXJ2ZXI6ICcgKyBKU09OLnN0cmluZ2lmeShzZWVuKSk7CiAgYXNzZXJ0Lm9rKGZhaWxlZE5hbWVkLCAndGhlIHJvdyBu
YW1lcyB0aGUgZmFpbHVyZSBpdCB3YXMgZ2l2ZW46ICcgKyBKU09OLnN0cmluZ2lmeShzZWVuKSk7CgogIC8vIGFuZCBhZnRlciBhIHJlbG9hZCB0aGUgY2Fy
ZCBkb2VzIG5vdCBjbGFpbSB0byBiZSBmaW5pc2hpbmcgdGhlIHRhc2sgdGhlIHNlcnZlciByZWZ1c2VkCiAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6
ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICBjb25zdCBjYXJkTGluZSA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgZWwgPSBkb2N1bWVu
dC5nZXRFbGVtZW50QnlJZCgnZGxTdGF0dXMnKTsKICAgIHJldHVybiBlbCA/IChlbC50ZXh0Q29udGVudCB8fCAnJykucmVwbGFjZSgvXHMrL2csICcgJyku
dHJpbSgpIDogJyc7CiAgfSk7CiAgY29uc3QgY2FyZHMgPSBbXTsKICBsZXQgZmluaXNoaW5nID0gJyc7CiAgZm9yIChsZXQgaSA9IDA7IGkgPCAxMjsgaSsr
KSB7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDEwMDApOwogICAgY29uc3QgYyA9IGF3YWl0IGNhcmRMaW5lKCk7CiAgICBpZiAoY2FyZHNbY2FyZHMu
bGVuZ3RoIC0gMV0gIT09IGMpIGNhcmRzLnB1c2goYyk7CiAgICBpZiAoL0ZpbmlzaGluZyB0aGUgZG93bmxvYWQgeW91IHN0YXJ0ZWQgYmVmb3JlIHRoZSBw
YWdlIHJlbG9hZGVkL2kudGVzdChjKSkgeyBmaW5pc2hpbmcgPSBjOyBicmVhazsgfQogIH0KICBjb25zb2xlLmxvZygnY2FyZCBhZnRlciByZWxvYWQgJyAr
IEpTT04uc3RyaW5naWZ5KGNhcmRzKSk7CiAgY29uc3QgYWZ0ZXIgPSBhd2FpdCByb3coKTsKICBjb25zb2xlLmxvZygnYWZ0ZXIgcmVsb2FkICcgKyBKU09O
LnN0cmluZ2lmeShhZnRlcikpOwogIGFzc2VydC5lcXVhbCghIWZpbmlzaGluZywgZmFsc2UsICdhIHJlbG9hZGVkIHBhZ2UgZG9lcyBub3Qgc2F5IGl0IGlz
IGZpbmlzaGluZyBhIGRvd25sb2FkIHRoZSBzZXJ2ZXIgcmVmdXNlZDogJyArIEpTT04uc3RyaW5naWZ5KGNhcmRzKSk7CiAgYXNzZXJ0LmVxdWFsKC9XYWl0
aW5nLy50ZXN0KGFmdGVyKSwgZmFsc2UsICdhIGZhaWxlZCB0YXNrIGRvZXMgbm90IGNvbWUgYmFjayBhcyBXYWl0aW5nOiAnICsgSlNPTi5zdHJpbmdpZnko
YWZ0ZXIpKTsKICBhc3NlcnQub2soL2Vycm9yfGZhaWxlZHxjb3VsZCBub3R8ZGlkIG5vdHxUcnkgYWdhaW4vaS50ZXN0KGFmdGVyKSwgJ3RoZSByZXN0b3Jl
ZCByb3cgc3RpbGwgbmFtZXMgdGhlIGZhaWx1cmU6ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwogIGNvbnNvbGUubG9nKCdQQVNTIGEgcmVsb2FkZWQg
cGFnZSBkb2VzIG5vdCBmaW5pc2ggYSBkb3dubG9hZCB0aGUgc2VydmVyIHJlZnVzZWQnKTsKfSkuY2F0Y2goZXJyb3IgPT4geyBjb25zb2xlLmVycm9yKGVy
cm9yLm1lc3NhZ2UgPyBlcnJvci5tZXNzYWdlLnNwbGl0KCdcbicpWzBdIDogZXJyb3IpOyBwcm9jZXNzLmV4aXRDb2RlID0gMTsgfSk7Cg==""").decode('utf-8'))
print('prep: wrote ' + sys.argv[1])
PYGQ
fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-2\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
python3 scripts/mkpatch.py "/tmp/module-$N-reload-refused.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-reload-refused.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD $PREP"
echo "delete $OLDB"
echo "patch /tmp/module-$N-reload-refused.py"
