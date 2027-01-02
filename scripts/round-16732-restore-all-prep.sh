#!/bin/sh
# Round 16732 (downloader): a reload brings back every row the queue was holding, not only the one that finished.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=16732
GUARD="tests/round$N-a-reload-brings-back-every-row-the-queue-held.browser.cjs"
PREP="scripts/round-$N-restore-all-prep.sh"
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
if 'restoreAll16732' in src:
    sweep(old); print('prep: a reload already brings back every row'); raise SystemExit(0)
def once(text, before, after, label):
    n = text.count(before)
    if n != 1:
        raise SystemExit('prep: REFUSED - ' + label + ' matched ' + str(n) + ' time(s), not once')
    return text.replace(before, after, 1)

src = once(src,
  '    if (!saved || !saved.length || Q.length) return;\n'
  '    saved.forEach(function (row) {\n'
  '      if (!row || !row.body || typeof row.body !== "object" || !row.body.url) return;\n'
  '      qAddRow16311(row && row.err ? { id: ++qSeq, body: row.body, title: row.title || "", status: "error", progress: 0, err: row.err }\n'
  '        : { id: ++qSeq, body: row.body, title: row.title || "", status: "waiting", progress: 0 });\n'
  '    });\n'
  '    if (!Q.length) return;\n'
  '    qRender();',
  '    if (!saved || !saved.length) return;\n'
  '    /* Round 16732 (downloader): restoreAll16732 - every row the store holds comes back, not only the one that finished.\n'
  '       Measured at 390x844: a batch of three ended "1 finished, 2 failed.", the store held all three (the two failures with\n'
  '       their reasons), and a reload brought back the finished row alone - this returned early because the card had already\n'
  '       put its finished download in the list, so the two failures the person could have retried were gone with nothing said. */\n'
  '    var came16732 = 0;\n'
  '    saved.forEach(function (row) {\n'
  '      if (!row || !row.body || typeof row.body !== "object" || !row.body.url) return;\n'
  '      /* the same link twice is one row, so a row already on screen is not added again */\n'
  '      for (var i16732 = 0; i16732 < Q.length; i16732++) { if (Q[i16732] && Q[i16732].body && Q[i16732].body.url === row.body.url) return; }\n'
  '      if (row.err) { qAddRow16311({ id: ++qSeq, body: row.body, title: row.title || "", status: "error", progress: 0, err: row.err }); return; }\n'
  '      came16732++;\n'
  '      qAddRow16311({ id: ++qSeq, body: row.body, title: row.title || "", status: "waiting", progress: 0 });\n'
  '    });\n'
  '    if (!Q.length) return;\n'
  '    qRender();',
  'the restore block')

src = once(src,
  '    qCameBack922 = Q.length;\n'
  '    statusEl.textContent = (qCameBack922 === 1 ? T("1 queued download came back and is waiting. Tap Start downloads.") : T("{n} queued downloads came back and are waiting. Tap Start downloads.")).replace("{n}", qCameBack922);',
  '    /* Round 16732 (downloader): the count is the rows that came back waiting, not every row on screen - a row that came\n'
  '       back failed is not waiting for a start, and a row the card already held never came back at all. */\n'
  '    qCameBack922 = came16732;\n'
  '    if (came16732) statusEl.textContent = (qCameBack922 === 1 ? T("1 queued download came back and is waiting. Tap Start downloads.") : T("{n} queued downloads came back and are waiting. Tap Start downloads.")).replace("{n}", qCameBack922);',
  'the came-back line')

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
print('prep: a reload brings back every row the queue held')
PYKQ
if [ ! -f "$GUARD" ]; then
python3 - "$GUARD" <<'PYGQ'
import base64, sys
open(sys.argv[1], 'w', encoding='utf-8').write(base64.b64decode("""Ly8gR1VBUkQtQlVER0VUOiAxNDAgcyAtIG9uZSBib290OiB0aHJlZSByb3dzLCBvbmUgZmluaXNoZXMgYW5kIHR3byBmYWlsLCB0aGVuIHRoZSBzYW1lIHF1
ZXVlIGFmdGVyIGEgcmVsb2FkLgovLyBSb3VuZCAxNjczMiAoZG93bmxvYWRlcik6IGEgcmVsb2FkIGJyaW5ncyBiYWNrIGV2ZXJ5IHJvdyB0aGUgcXVldWUg
d2FzIGhvbGRpbmcsIG5vdCBvbmx5IHRoZSBvbmUgdGhhdCBmaW5pc2hlZC4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7
CgpyZXF1aXJlKF9fZGlybmFtZSArICcvcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBjb25zdCBBUEkgPSAnaHR0
cHM6Ly92cC1kb3dubG9hZGVyLm9ucmVuZGVyLmNvbSc7CiAgY29uc3QgSU5GTyA9IHsgc3RhdHVzOiAnZG9uZScsIHJlc3VsdDogeyB0aXRsZTogJ0NsaXAn
LCBkdXJhdGlvbjogMzAsIHVwbG9hZGVyOiAneCcsIHNpdGU6ICdGaXh0dXJlJywgZm9ybWF0czogW3sgaWQ6ICdiZXN0JywgZXh0OiAnbXA0Jywga2luZDog
J3ZpZGVvK2F1ZGlvJywgaGVpZ2h0OiA3MjAsIHdpZHRoOiAxMjgwLCBmcHM6IDMwLCB0YnI6IDkwMCwgc2l6ZTogNDAwMDAwMCwgbm90ZTogJzcyMHAnLCBw
cm90b2NvbDogJ2h0dHBzJyB9XSwgc3VidGl0bGVzOiB7fSB9IH07CiAgY29uc3QgYnl0ZXMgPSBCdWZmZXIuZnJvbSgnR1VBUkQtTVA0LUJZVEVTJyk7CiAg
bGV0IG4gPSAwOwogIGF3YWl0IHAucm91dGUoQVBJICsgJy8qKicsIGFzeW5jIHJvdXRlID0+IHsKICAgIGNvbnN0IHJlcSA9IHJvdXRlLnJlcXVlc3QoKSwg
dXJsID0gcmVxLnVybCgpLCBtZXRob2QgPSByZXEubWV0aG9kKCk7CiAgICBpZiAobWV0aG9kID09PSAnUE9TVCcgJiYgdXJsLmVuZHNXaXRoKCcvdGFza3Mn
KSkgewogICAgICBsZXQgYiA9IHt9OyB0cnkgeyBiID0gSlNPTi5wYXJzZShyZXEucG9zdERhdGEoKSB8fCAne30nKTsgfSBjYXRjaCAoZSkge30KICAgICAg
aWYgKGIudHlwZSA9PT0gJ2luZm8nKSByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1czogMjAwLCBjb250ZW50VHlwZTogJ2FwcGxpY2F0aW9uL2pzb24n
LCBib2R5OiBKU09OLnN0cmluZ2lmeSh7IGlkOiAnaW5mby0xJyB9KSB9KTsKICAgICAgbisrOwogICAgICByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1
czogMjAwLCBjb250ZW50VHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nLCBib2R5OiBKU09OLnN0cmluZ2lmeSh7IGlkOiAnZGwtJyArIG4gfSkgfSk7CiAgICB9
CiAgICBpZiAoL1wvdGFza3NcL2luZm8tMSQvLnRlc3QodXJsKSkgcmV0dXJuIHJvdXRlLmZ1bGZpbGwoeyBzdGF0dXM6IDIwMCwgY29udGVudFR5cGU6ICdh
cHBsaWNhdGlvbi9qc29uJywgYm9keTogSlNPTi5zdHJpbmdpZnkoSU5GTykgfSk7CiAgICBpZiAoL1wvdGFza3NcL2RsLTEkLy50ZXN0KHVybCkpIHJldHVy
biByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiAyMDAsIGNvbnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbicsIGJvZHk6IEpTT04uc3RyaW5naWZ5KHsgc3Rh
dHVzOiAnZG9uZScsIGZpbGU6ICcvZmlsZXMvZGwtMScsIG5hbWU6ICdjbGlwLm1wNCcsIHNpemU6IGJ5dGVzLmxlbmd0aCB9KSB9KTsKICAgIGlmICgvXC90
YXNrc1wvZGwtWzIzXSQvLnRlc3QodXJsKSkgcmV0dXJuIHJvdXRlLmZ1bGZpbGwoeyBzdGF0dXM6IDQwMCwgY29udGVudFR5cGU6ICdhcHBsaWNhdGlvbi9q
c29uJywgYm9keTogSlNPTi5zdHJpbmdpZnkoeyBjb2RlOiAnc2VydmVyX2Vycm9yJywgbWVzc2FnZTogJ3RoZSBzZXJ2ZXIgY291bGQgbm90IG1ha2UgdGhh
dCBmaWxlJyB9KSB9KTsKICAgIGlmICgvXC9maWxlc1wvLy50ZXN0KHVybCkpIHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiAyMDAsIGNvbnRlbnRU
eXBlOiAndmlkZW8vbXA0JywgYm9keTogYnl0ZXMgfSk7CiAgICByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1czogMjAwLCBjb250ZW50VHlwZTogJ2Fw
cGxpY2F0aW9uL2pzb24nLCBib2R5OiAnW10nIH0pOwogIH0pOwogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDgwMCk7CiAgY29u
c3Qgcm93cyA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjZGxRIGxpJykpLm1hcChsaSA9
PiAobGkudGV4dENvbnRlbnQgfHwgJycpLnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKSkpOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBpZiAod2lu
ZG93LnZwRXhwYW5kU2VjdGlvbikgd2luZG93LnZwRXhwYW5kU2VjdGlvbignZGwnKTsgfSk7CiAgZm9yIChjb25zdCB1IG9mIFsnaHR0cHM6Ly92aW1lby5j
b20vNDQ0NDQ0NDQxJywgJ2h0dHBzOi8vdmltZW8uY29tLzQ0NDQ0NDQ0MicsICdodHRwczovL3ZpbWVvLmNvbS80NDQ0NDQ0NDMnXSkgewogICAgYXdhaXQg
cC5sb2NhdG9yKCcjZGxVcmwnKS5maWxsKHUpOwogICAgYXdhaXQgcC5sb2NhdG9yKCcjZGxJbmZvQnRuJykuY2xpY2soKTsKICAgIGF3YWl0IHAud2FpdEZv
clRpbWVvdXQoMTQwMCk7CiAgICBhd2FpdCBwLmxvY2F0b3IoJyNkbFFWaWRlb0J0bicpLmNsaWNrKHsgZm9yY2U6IHRydWUgfSk7CiAgICBhd2FpdCBwLndh
aXRGb3JUaW1lb3V0KDYwMCk7CiAgfQogIGZvciAobGV0IGkgPSAwOyBpIDwgMTA7IGkrKykgeyBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDIwMDApOyBjb25z
dCByID0gKGF3YWl0IHJvd3MoKSkuam9pbignICcpOyBpZiAoIS9Eb3dubG9hZGluZ3xXYWl0aW5nIGZvciBhIGZyZWUgc2xvdHxXYWtpbmcvLnRlc3Qocikp
IGJyZWFrOyB9CiAgY29uc3QgZW5kZWQgPSBhd2FpdCByb3dzKCk7CiAgY29uc29sZS5sb2coJ2VuZGVkICcgKyBKU09OLnN0cmluZ2lmeShlbmRlZCkpOwog
IGFzc2VydC5lcXVhbChlbmRlZC5sZW5ndGgsIDMsICd0aGUgYmF0Y2ggZW5kcyB3aXRoIHRocmVlIHJvd3M6ICcgKyBKU09OLnN0cmluZ2lmeShlbmRlZCkp
OwogIGFzc2VydC5lcXVhbChlbmRlZC5maWx0ZXIodCA9PiAvZXJyb3J8ZmFpbGVkfGNvdWxkIG5vdHxkaWQgbm90fFRyeSBhZ2Fpbi9pLnRlc3QodCkpLmxl
bmd0aCwgMiwgJ3R3byBvZiB0aGVtIG5hbWUgYSBmYWlsdXJlOiAnICsgSlNPTi5zdHJpbmdpZnkoZW5kZWQpKTsKCiAgLy8gdGhlIHN0b3JlIGhvbGRzIGV2
ZXJ5IHJvdzsgYSByZWxvYWQgaGFzIHRvIGJyaW5nIGV2ZXJ5IG9uZSBvZiB0aGVtIGJhY2ssIG5vdCBvbmx5IHRoZSBvbmUgdGhhdCBmaW5pc2hlZAogIGF3
YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg0MDAwKTsKICBhd2FpdCBw
LmV2YWx1YXRlKCgpID0+IHsgaWYgKHdpbmRvdy52cEV4cGFuZFNlY3Rpb24pIHdpbmRvdy52cEV4cGFuZFNlY3Rpb24oJ2RsJyk7IH0pOwogIGF3YWl0IHAu
d2FpdEZvclRpbWVvdXQoNjAwKTsKICBjb25zdCBhZnRlciA9IGF3YWl0IHJvd3MoKTsKICBjb25zb2xlLmxvZygnYWZ0ZXIgcmVsb2FkICcgKyBKU09OLnN0
cmluZ2lmeShhZnRlcikpOwogIGFzc2VydC5lcXVhbChhZnRlci5sZW5ndGgsIDMsICdhIHJlbG9hZCBicmluZ3MgYmFjayBhbGwgdGhyZWUgcm93czogJyAr
IEpTT04uc3RyaW5naWZ5KGFmdGVyKSk7CiAgYXNzZXJ0LmVxdWFsKGFmdGVyLmZpbHRlcih0ID0+IC9lcnJvcnxmYWlsZWR8Y291bGQgbm90fGRpZCBub3R8
VHJ5IGFnYWluL2kudGVzdCh0KSkubGVuZ3RoLCAyLCAnYm90aCBmYWlsdXJlcyBzdGlsbCBuYW1lIHRoZWlyIHJlYXNvbjogJyArIEpTT04uc3RyaW5naWZ5
KGFmdGVyKSk7CiAgYXNzZXJ0Lm9rKGFmdGVyLnNvbWUodCA9PiAvU2F2ZS9pLnRlc3QodCkpLCAnYW5kIHRoZSBmaW5pc2hlZCByb3cgc3RpbGwgb2ZmZXJz
IGl0cyBTYXZlOiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIpKTsKICBjb25zb2xlLmxvZygnUEFTUyBhIHJlbG9hZCBicmluZ3MgYmFjayBldmVyeSByb3cg
dGhlIHF1ZXVlIGhlbGQsIGZhaWx1cmVzIHdpdGggdGhlaXIgcmVhc29ucycpOwp9KS5jYXRjaChlcnJvciA9PiB7IGNvbnNvbGUuZXJyb3IoZXJyb3IubWVz
c2FnZSA/IGVycm9yLm1lc3NhZ2Uuc3BsaXQoJ1xuJylbMF0gOiBlcnJvcik7IHByb2Nlc3MuZXhpdENvZGUgPSAxOyB9KTsK""").decode('utf-8'))
print('prep: wrote ' + sys.argv[1])
PYGQ
fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-2\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
python3 scripts/mkpatch.py "/tmp/module-$N-restore-all.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-restore-all.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD $PREP"
echo "delete $OLDB"
echo "patch /tmp/module-$N-restore-all.py"
