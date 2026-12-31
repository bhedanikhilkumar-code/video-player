#!/bin/sh
# Round 16913 (downloader): a row whose task answered an error names it, even when another row in the batch finished first.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=16913
GUARD="tests/round$N-a-batch-row-names-the-error-its-task-answered.browser.cjs"
PREP="scripts/round-$N-batch-row-error-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
OLDB=$(git ls-files 'app-2.*.js')
python3 - "$N" <<'PYKQ'
import hashlib, os, re, sys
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
if 'batchRowErr16913' in src:
    sweep(old); print('prep: the batch row already names its error'); raise SystemExit(0)
def once(text, before, after, label):
    n = text.count(before)
    if n != 1:
        raise SystemExit('prep: REFUSED - ' + label + ' matched ' + str(n) + ' time(s), not once')
    return text.replace(before, after, 1)

src = once(src,
  'if (!s || typeof s.status !== "string" || !s.status) throw { code: "bad_answer", status: 200 };',
  '/* Round 16913 (downloader): batchRowErr16913 - an answer that carries the server\'s own error code is not an unreadable\n'
  '               answer. Measured in a batch whose first row finished: the second row\'s task answered HTTP 400\n'
  '               {code:"server_error"} and the row promised "Waking up the free server" for the whole retry schedule, because\n'
  '               the code was thrown away with the missing status. The code rides along now, so the row names the failure. */\n'
  '            if (!s || typeof s.status !== "string" || !s.status) throw { code: (s && typeof s.code === "string" && s.code) ? s.code : "bad_answer", status: 200 };',
  'the poll answer check')

src = once(src,
  '    bad_kind: "The server did not understand that download type. Try the video or MP3 button."',
  '    bad_kind: "The server did not understand that download type. Try the video or MP3 button.",\n'
  '    /* Round 16913 (downloader): the code the server itself uses when it could not make the file. */\n'
  '    server_error: "The free server could not make that file. Try again, or try another link."',
  'the server_error sentence')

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
print('prep: a batch row names the error its task answered')
PYKQ
if [ ! -f "$GUARD" ]; then
python3 - "$GUARD" <<'PYGQ'
import base64, sys
open(sys.argv[1], 'w', encoding='utf-8').write(base64.b64decode("""Ly8gR1VBUkQtQlVER0VUOiAxMjAgcyAtIG9uZSBib290OiBhIGJhdGNoIHdob3NlIGZpcnN0IHJvdyBmaW5pc2hlcyBhbmQgd2hvc2Ugc2Vjb25kIHRhc2sg
YW5zd2VycyBhbiBlcnJvci4KLy8gUm91bmQgMTY5MTMgKGRvd25sb2FkZXIpOiBhIHJvdyB3aG9zZSB0YXNrIGFuc3dlcmVkIGFuIGVycm9yIG5hbWVzIGl0
LCBldmVuIHdoZW4gYW5vdGhlciByb3cgaW4gdGhlIGJhdGNoIGZpbmlzaGVkIGZpcnN0Lgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9z
dHJpY3QnKTsKCnJlcXVpcmUoX19kaXJuYW1lICsgJy9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGNvbnN0IEFQ
SSA9ICdodHRwczovL3ZwLWRvd25sb2FkZXIub25yZW5kZXIuY29tJzsKICBjb25zdCBJTkZPID0geyBzdGF0dXM6ICdkb25lJywgcmVzdWx0OiB7IHRpdGxl
OiAnQ2xpcCcsIGR1cmF0aW9uOiAzMCwgdXBsb2FkZXI6ICd4Jywgc2l0ZTogJ0ZpeHR1cmUnLCBmb3JtYXRzOiBbeyBpZDogJ2Jlc3QnLCBleHQ6ICdtcDQn
LCBraW5kOiAndmlkZW8rYXVkaW8nLCBoZWlnaHQ6IDcyMCwgd2lkdGg6IDEyODAsIGZwczogMzAsIHRicjogOTAwLCBzaXplOiA0MDAwMDAwLCBub3RlOiAn
NzIwcCcsIHByb3RvY29sOiAnaHR0cHMnIH1dLCBzdWJ0aXRsZXM6IHt9IH0gfTsKICBjb25zdCBieXRlcyA9IEJ1ZmZlci5mcm9tKCdNJyk7CiAgbGV0IG4g
PSAwOwogIGF3YWl0IHAucm91dGUoQVBJICsgJy8qKicsIGFzeW5jIHJvdXRlID0+IHsKICAgIGNvbnN0IHJlcSA9IHJvdXRlLnJlcXVlc3QoKSwgdXJsID0g
cmVxLnVybCgpLCBtZXRob2QgPSByZXEubWV0aG9kKCk7CiAgICBpZiAobWV0aG9kID09PSAnUE9TVCcgJiYgdXJsLmVuZHNXaXRoKCcvdGFza3MnKSkgewog
ICAgICBsZXQgYiA9IHt9OyB0cnkgeyBiID0gSlNPTi5wYXJzZShyZXEucG9zdERhdGEoKSB8fCAne30nKTsgfSBjYXRjaCAoZSkge30KICAgICAgaWYgKGIu
dHlwZSA9PT0gJ2luZm8nKSByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1czogMjAwLCBjb250ZW50VHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nLCBib2R5
OiBKU09OLnN0cmluZ2lmeSh7IGlkOiAnaW5mby0xJyB9KSB9KTsKICAgICAgbisrOwogICAgICByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1czogMjAw
LCBjb250ZW50VHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nLCBib2R5OiBKU09OLnN0cmluZ2lmeSh7IGlkOiAnZGwtJyArIG4gfSkgfSk7CiAgICB9CiAgICBp
ZiAoL1wvdGFza3NcL2luZm8tMSQvLnRlc3QodXJsKSkgcmV0dXJuIHJvdXRlLmZ1bGZpbGwoeyBzdGF0dXM6IDIwMCwgY29udGVudFR5cGU6ICdhcHBsaWNh
dGlvbi9qc29uJywgYm9keTogSlNPTi5zdHJpbmdpZnkoSU5GTykgfSk7CiAgICBpZiAoL1wvdGFza3NcL2RsLTEkLy50ZXN0KHVybCkpIHJldHVybiByb3V0
ZS5mdWxmaWxsKHsgc3RhdHVzOiAyMDAsIGNvbnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbicsIGJvZHk6IEpTT04uc3RyaW5naWZ5KHsgc3RhdHVzOiAn
ZG9uZScsIGZpbGU6ICcvZmlsZXMvZGwtMScsIG5hbWU6ICdjbGlwLm1wNCcsIHNpemU6IGJ5dGVzLmxlbmd0aCB9KSB9KTsKICAgIGlmICgvXC90YXNrc1wv
ZGwtLy50ZXN0KHVybCkpIHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiA0MDAsIGNvbnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbicsIGJvZHk6
IEpTT04uc3RyaW5naWZ5KHsgY29kZTogJ3NlcnZlcl9lcnJvcicsIG1lc3NhZ2U6ICd0aGUgc2VydmVyIGNvdWxkIG5vdCBtYWtlIHRoYXQgZmlsZScgfSkg
fSk7CiAgICBpZiAoL1wvZmlsZXNcLy8udGVzdCh1cmwpKSByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1czogMjAwLCBjb250ZW50VHlwZTogJ3ZpZGVv
L21wNCcsIGJvZHk6IGJ5dGVzIH0pOwogICAgcmV0dXJuIHJvdXRlLmZ1bGZpbGwoeyBzdGF0dXM6IDIwMCwgY29udGVudFR5cGU6ICdhcHBsaWNhdGlvbi9q
c29uJywgYm9keTogJ1tdJyB9KTsKICB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg4MDApOwogIGNvbnN0IHJvd3MgPSAo
KSA9PiBwLmV2YWx1YXRlKCgpID0+IEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI2RsUSBsaScpKS5tYXAobGkgPT4gKGxpLnRleHRD
b250ZW50IHx8ICcnKS5yZXBsYWNlKC9ccysvZywgJyAnKS50cmltKCkpKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgaWYgKHdpbmRvdy52cEV4cGFu
ZFNlY3Rpb24pIHdpbmRvdy52cEV4cGFuZFNlY3Rpb24oJ2RsJyk7IH0pOwogIGZvciAoY29uc3QgdSBvZiBbJ2h0dHBzOi8vdmltZW8uY29tLzE0MTQxNDE0
MScsICdodHRwczovL3ZpbWVvLmNvbS8xNDE0MTQxNDInXSkgewogICAgYXdhaXQgcC5sb2NhdG9yKCcjZGxVcmwnKS5maWxsKHUpOwogICAgYXdhaXQgcC5s
b2NhdG9yKCcjZGxJbmZvQnRuJykuY2xpY2soKTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTQwMCk7CiAgICBhd2FpdCBwLmxvY2F0b3IoJyNkbFFW
aWRlb0J0bicpLmNsaWNrKHsgZm9yY2U6IHRydWUgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDUwMCk7CiAgfQogIGxldCBzZWNvbmQgPSAnJywg
d2FraW5nID0gJyc7CiAgZm9yIChsZXQgaSA9IDA7IGkgPCAxNDsgaSsrKSB7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDIwMDApOwogICAgY29uc3Qg
cnMgPSBhd2FpdCByb3dzKCk7CiAgICBzZWNvbmQgPSByc1sxXSB8fCAnJzsKICAgIGlmICgvZXJyb3J8ZmFpbGVkfGNvdWxkIG5vdHxkaWQgbm90fFRyeSBh
Z2Fpbi9pLnRlc3Qoc2Vjb25kKSkgYnJlYWs7CiAgICBpZiAoL1dha2luZyB1cCB0aGUgZnJlZSBzZXJ2ZXIvaS50ZXN0KHNlY29uZCkpIHdha2luZyA9IHNl
Y29uZDsKICB9CiAgY29uc29sZS5sb2coJ3Jvd3M9JyArIEpTT04uc3RyaW5naWZ5KGF3YWl0IHJvd3MoKSkgKyAnIHdha2luZz0nICsgSlNPTi5zdHJpbmdp
Znkod2FraW5nKSk7CiAgYXNzZXJ0LmVxdWFsKC9XYWtpbmcgdXAgdGhlIGZyZWUgc2VydmVyL2kudGVzdChzZWNvbmQpLCBmYWxzZSwgJ3RoZSBzZWNvbmQg
cm93IGRvZXMgbm90IHByb21pc2UgYSB3YWtpbmcgc2VydmVyIG92ZXIgYSB0YXNrIHRoYXQgYW5zd2VyZWQgYW4gZXJyb3I6ICcgKyBKU09OLnN0cmluZ2lm
eShzZWNvbmQpKTsKICBhc3NlcnQub2soL2Vycm9yfGZhaWxlZHxjb3VsZCBub3R8ZGlkIG5vdHxUcnkgYWdhaW4vaS50ZXN0KHNlY29uZCksICd0aGUgc2Vj
b25kIHJvdyBuYW1lcyB0aGUgZXJyb3IgaXQgd2FzIGdpdmVuOiAnICsgSlNPTi5zdHJpbmdpZnkoc2Vjb25kKSk7CiAgY29uc29sZS5sb2coJ1BBU1MgYSBy
b3cgaW4gYSBiYXRjaCBuYW1lcyB0aGUgZXJyb3IgaXRzIHRhc2sgYW5zd2VyZWQsIGFmdGVyIGFub3RoZXIgcm93IGZpbmlzaGVkJyk7Cn0pLmNhdGNoKGVy
cm9yID0+IHsgY29uc29sZS5lcnJvcihlcnJvci5tZXNzYWdlID8gZXJyb3IubWVzc2FnZS5zcGxpdCgnXG4nKVswXSA6IGVycm9yKTsgcHJvY2Vzcy5leGl0
Q29kZSA9IDE7IH0pOwo=""").decode('utf-8'))
print('prep: wrote ' + sys.argv[1])
PYGQ
fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-2\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-batch-row-error.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-batch-row-error.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD $PREP"
echo "delete $OLDB"
echo "patch /tmp/module-$N-batch-row-error.py"
