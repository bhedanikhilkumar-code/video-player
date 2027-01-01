#!/bin/sh
# Round 16926 (downloader): clearing the queue's ended rows stops the live region describing rows that are gone.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=16926
GUARD="tests/round$N-clearing-the-queue-stops-describing-the-rows.browser.cjs"
PREP="scripts/round-$N-clear-live-region-prep.sh"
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
if 'clearLiveRegion16926' in src:
    sweep(old); print('prep: the clear already speaks its own sentence'); raise SystemExit(0)
OLD = """    if (n) window.vpToastUndo(
      (nFin && nErr
        ? T("Cleared {n} finished and {m} failed downloads.").replace("{n}", nFin).replace("{m}", nErr)
        : nErr
          ? T("Cleared {n} failed downloads.").replace("{n}", nErr)
          : T("Cleared {n} finished downloads.").replace("{n}", nFin)),"""
NEW = """    /* Round 16926 (downloader): clearLiveRegion16926 - the queue's live region kept the sentence the cleared rows had put
       there. Measured with one finished and one failed row: the clear emptied the queue and the region still said "Tap the
       Retry failed button to try again." over a card with no failed row and no Retry failed button. It says what the clear
       did now, the same sentence the toast carries. */
    var clearNote16926 = nFin && nErr
      ? T("Cleared {n} finished and {m} failed downloads.").replace("{n}", nFin).replace("{m}", nErr)
      : nErr
        ? T("Cleared {n} failed downloads.").replace("{n}", nErr)
        : T("Cleared {n} finished downloads.").replace("{n}", nFin);
    if (n) qSr(clearNote16926);
    if (n) window.vpToastUndo(
      clearNote16926,"""
if src.count(OLD) != 1:
    raise SystemExit('prep: REFUSED - the clear block matched ' + str(src.count(OLD)) + ' time(s), not once')
src = src.replace(OLD, NEW, 1)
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
print('prep: the clear speaks its own sentence in the live region')
PYKQ
if [ ! -f "$GUARD" ]; then
python3 - "$GUARD" <<'PYGQ'
import base64, sys
open(sys.argv[1], 'w', encoding='utf-8').write(base64.b64decode("""Ly8gR1VBUkQtQlVER0VUOiAxMjAgcyAtIG9uZSBib290OiBhIG1peGVkIGJhdGNoLCB0aGVuICJDbGVhciBmaW5pc2hlZCBhbmQgZmFpbGVkIiwgdGhlbiB3
aGF0IHRoZSBxdWV1ZSdzIGxpdmUgcmVnaW9uIHNheXMuCi8vIFJvdW5kIDE2OTI2IChkb3dubG9hZGVyKTogY2xlYXJpbmcgdGhlIHF1ZXVlJ3MgZW5kZWQg
cm93cyBzdG9wcyB0aGUgbGl2ZSByZWdpb24gZGVzY3JpYmluZyByb3dzIHRoYXQgYXJlIGdvbmUuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNz
ZXJ0L3N0cmljdCcpOwoKcmVxdWlyZShfX2Rpcm5hbWUgKyAnL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgY29u
c3QgQVBJID0gJ2h0dHBzOi8vdnAtZG93bmxvYWRlci5vbnJlbmRlci5jb20nOwogIGNvbnN0IElORk8gPSB7IHN0YXR1czogJ2RvbmUnLCByZXN1bHQ6IHsg
dGl0bGU6ICdDbGlwJywgZHVyYXRpb246IDMwLCB1cGxvYWRlcjogJ3gnLCBzaXRlOiAnRml4dHVyZScsIGZvcm1hdHM6IFt7IGlkOiAnYmVzdCcsIGV4dDog
J21wNCcsIGtpbmQ6ICd2aWRlbythdWRpbycsIGhlaWdodDogNzIwLCB3aWR0aDogMTI4MCwgZnBzOiAzMCwgdGJyOiA5MDAsIHNpemU6IDQwMDAwMDAsIG5v
dGU6ICc3MjBwJywgcHJvdG9jb2w6ICdodHRwcycgfV0sIHN1YnRpdGxlczoge30gfSB9OwogIGNvbnN0IGJ5dGVzID0gQnVmZmVyLmZyb20oJ00nKTsKICBs
ZXQgbiA9IDA7CiAgYXdhaXQgcC5yb3V0ZShBUEkgKyAnLyoqJywgYXN5bmMgcm91dGUgPT4gewogICAgY29uc3QgcmVxID0gcm91dGUucmVxdWVzdCgpLCB1
cmwgPSByZXEudXJsKCksIG1ldGhvZCA9IHJlcS5tZXRob2QoKTsKICAgIGlmIChtZXRob2QgPT09ICdQT1NUJyAmJiB1cmwuZW5kc1dpdGgoJy90YXNrcycp
KSB7CiAgICAgIGxldCBiID0ge307IHRyeSB7IGIgPSBKU09OLnBhcnNlKHJlcS5wb3N0RGF0YSgpIHx8ICd7fScpOyB9IGNhdGNoIChlKSB7fQogICAgICBp
ZiAoYi50eXBlID09PSAnaW5mbycpIHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiAyMDAsIGNvbnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbics
IGJvZHk6IEpTT04uc3RyaW5naWZ5KHsgaWQ6ICdpbmZvLTEnIH0pIH0pOwogICAgICBuKys7CiAgICAgIHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVz
OiAyMDAsIGNvbnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbicsIGJvZHk6IEpTT04uc3RyaW5naWZ5KHsgaWQ6ICdkbC0nICsgbiB9KSB9KTsKICAgIH0K
ICAgIGlmICgvXC90YXNrc1wvaW5mby0xJC8udGVzdCh1cmwpKSByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1czogMjAwLCBjb250ZW50VHlwZTogJ2Fw
cGxpY2F0aW9uL2pzb24nLCBib2R5OiBKU09OLnN0cmluZ2lmeShJTkZPKSB9KTsKICAgIGlmICgvXC90YXNrc1wvZGwtMSQvLnRlc3QodXJsKSkgcmV0dXJu
IHJvdXRlLmZ1bGZpbGwoeyBzdGF0dXM6IDIwMCwgY29udGVudFR5cGU6ICdhcHBsaWNhdGlvbi9qc29uJywgYm9keTogSlNPTi5zdHJpbmdpZnkoeyBzdGF0
dXM6ICdkb25lJywgZmlsZTogJy9maWxlcy9kbC0xJywgbmFtZTogJ2NsaXAubXA0Jywgc2l6ZTogYnl0ZXMubGVuZ3RoIH0pIH0pOwogICAgaWYgKC9cL3Rh
c2tzXC9kbC0vLnRlc3QodXJsKSkgcmV0dXJuIHJvdXRlLmZ1bGZpbGwoeyBzdGF0dXM6IDQwMCwgY29udGVudFR5cGU6ICdhcHBsaWNhdGlvbi9qc29uJywg
Ym9keTogSlNPTi5zdHJpbmdpZnkoeyBjb2RlOiAnc2VydmVyX2Vycm9yJywgbWVzc2FnZTogJ3RoZSBzZXJ2ZXIgY291bGQgbm90IG1ha2UgdGhhdCBmaWxl
JyB9KSB9KTsKICAgIGlmICgvXC9maWxlc1wvLy50ZXN0KHVybCkpIHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiAyMDAsIGNvbnRlbnRUeXBlOiAn
dmlkZW8vbXA0JywgYm9keTogYnl0ZXMgfSk7CiAgICByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1czogMjAwLCBjb250ZW50VHlwZTogJ2FwcGxpY2F0
aW9uL2pzb24nLCBib2R5OiAnW10nIH0pOwogIH0pOwogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDgwMCk7CiAgY29uc3Qgcm93
cyA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjZGxRIGxpJykpLm1hcChsaSA9PiAobGku
dGV4dENvbnRlbnQgfHwgJycpLnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKSkpOwogIGNvbnN0IHNyID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7IGNv
bnN0IGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZGxRU3InKTsgcmV0dXJuIGUgPyAoZS50ZXh0Q29udGVudCB8fCAnJykucmVwbGFjZSgvXHMrL2cs
ICcgJykudHJpbSgpIDogJyc7IH0pOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBpZiAod2luZG93LnZwRXhwYW5kU2VjdGlvbikgd2luZG93LnZwRXhw
YW5kU2VjdGlvbignZGwnKTsgfSk7CiAgZm9yIChjb25zdCB1IG9mIFsnaHR0cHM6Ly92aW1lby5jb20vMTUxNTE1MTUxJywgJ2h0dHBzOi8vdmltZW8uY29t
LzE1MTUxNTE1MiddKSB7CiAgICBhd2FpdCBwLmxvY2F0b3IoJyNkbFVybCcpLmZpbGwodSk7CiAgICBhd2FpdCBwLmxvY2F0b3IoJyNkbEluZm9CdG4nKS5j
bGljaygpOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNDAwKTsKICAgIGF3YWl0IHAubG9jYXRvcignI2RsUVZpZGVvQnRuJykuY2xpY2soeyBmb3Jj
ZTogdHJ1ZSB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNTAwKTsKICB9CiAgbGV0IGVuZGVkID0gW107CiAgZm9yIChsZXQgaSA9IDA7IGkgPCAy
MDsgaSsrKSB7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDIwMDApOwogICAgZW5kZWQgPSBhd2FpdCByb3dzKCk7CiAgICBpZiAoZW5kZWQubGVuZ3Ro
ID09PSAyICYmIGVuZGVkLmV2ZXJ5KHQgPT4gL1NhdmV8UmV0cnkvLnRlc3QodCkpKSBicmVhazsKICB9CiAgY29uc29sZS5sb2coJ2VuZGVkIHJvd3M9JyAr
IEpTT04uc3RyaW5naWZ5KGVuZGVkKSArICcgc3I9JyArIEpTT04uc3RyaW5naWZ5KGF3YWl0IHNyKCkpKTsKICBhc3NlcnQuZXF1YWwoZW5kZWQubGVuZ3Ro
LCAyLCAndGhlIGJhdGNoIGVuZHMgd2l0aCB0d28gcm93czogJyArIEpTT04uc3RyaW5naWZ5KGVuZGVkKSk7CiAgYXNzZXJ0Lm9rKGVuZGVkLmV2ZXJ5KHQg
PT4gL1NhdmV8UmV0cnkvLnRlc3QodCkpLCAnYm90aCByb3dzIGhhdmUgZW5kZWQsIG9uZSBmaW5pc2hlZCBhbmQgb25lIGZhaWxlZDogJyArIEpTT04uc3Ry
aW5naWZ5KGVuZGVkKSk7CiAgY29uc3Qgc3JCZWZvcmUgPSBhd2FpdCBzcigpOwogIGFzc2VydC5vaygvZmFpbHxlcnJvcnxjb3VsZCBub3R8ZGlkIG5vdC9p
LnRlc3Qoc3JCZWZvcmUpLCAndGhlIGxpdmUgcmVnaW9uIHNwZWFrcyB0aGUgZmFpbHVyZSBiZWZvcmUgdGhlIGNsZWFyOiAnICsgSlNPTi5zdHJpbmdpZnko
c3JCZWZvcmUpKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkbFFDbGVhckZpbicpOyBp
ZiAoYikgYi5jbGljaygpOyB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE1MDApOwogIGNvbnN0IGFmdGVyID0gYXdhaXQgc3IoKTsKICBjb25zdCBy
b3dzQWZ0ZXIgPSBhd2FpdCByb3dzKCk7CiAgY29uc29sZS5sb2coJ2FmdGVyIGNsZWFyIHJvd3M9JyArIEpTT04uc3RyaW5naWZ5KHJvd3NBZnRlcikgKyAn
IHNyPScgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwogIGFzc2VydC5lcXVhbChyb3dzQWZ0ZXIubGVuZ3RoLCAwLCAndGhlIGNsZWFyIHRha2VzIHRoZSBl
bmRlZCByb3dzOiAnICsgSlNPTi5zdHJpbmdpZnkocm93c0FmdGVyKSk7CiAgYXNzZXJ0LmVxdWFsKC9UYXAgdGhlIFJldHJ5IGZhaWxlZCBidXR0b258ZG93
bmxvYWQgZmFpbGVkL2kudGVzdChhZnRlciksIGZhbHNlLCAndGhlIGxpdmUgcmVnaW9uIHN0b3BzIGRlc2NyaWJpbmcgdGhlIHJvd3MgdGhlIGNsZWFyIHJl
bW92ZWQ6ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwogIGFzc2VydC5vaygvQ2xlYXJlZC9pLnRlc3QoYWZ0ZXIpLCAndGhlIGxpdmUgcmVnaW9uIHNh
eXMgd2hhdCB0aGUgY2xlYXIgZGlkOiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIpKTsKICBjb25zb2xlLmxvZygnUEFTUyB0aGUgcXVldWUgc3RvcHMgZGVz
Y3JpYmluZyByb3dzIGl0IGhhcyBjbGVhcmVkJyk7Cn0pLmNhdGNoKGVycm9yID0+IHsgY29uc29sZS5lcnJvcihlcnJvci5tZXNzYWdlID8gZXJyb3IubWVz
c2FnZS5zcGxpdCgnXG4nKVswXSA6IGVycm9yKTsgcHJvY2Vzcy5leGl0Q29kZSA9IDE7IH0pOwo=""").decode('utf-8'))
print('prep: wrote ' + sys.argv[1])
PYGQ
fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-2\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-clear-live-region.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-clear-live-region.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD $PREP"
echo "delete $OLDB"
echo "patch /tmp/module-$N-clear-live-region.py"
