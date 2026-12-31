#!/bin/sh
# Round 16695 (downloader): a failed queue row says the error it was given, and comes back as a failed row.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=16695
GUARD="tests/round$N-a-failed-queue-row-says-the-error-it-was-given.browser.cjs"
PREP="scripts/round-$N-queue-error-prep.sh"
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
if 'queueErrRow16700' in src:
    sweep(old); print('prep: the queue row already says the error it was given'); raise SystemExit(0)
def once(text, before, after, label):
    n = text.count(before)
    if n != 1:
        raise SystemExit('prep: REFUSED - ' + label + ' matched ' + str(n) + ' time(s), not once')
    return text.replace(before, after, 1)

src = once(src,
  'if (e && e.code === "no_task") return rej(e);',
  'if (e && e.code === "no_task") return rej(e);\n'
  '            /* Round 16700 (downloader): queueErrRow16700 - an answer that carries the server\'s own error code is an\n'
  '               answer, not a miss. Measured: a queued task whose poll answered HTTP 400 {code:"server_error"} every time\n'
  '               was counted as a miss, so the row kept polling under "Waking up the free server" and never named the\n'
  '               failure the server had already given it. */\n'
  '            if (e && e.code && e.status) return rej(e);',
  'the poll error branch')

src = once(src,
  'else if (it.status === "running") st.textContent = dlPct11950(it.progress, it);',
  'else if (it.status === "running") st.textContent = dlPct11950(it.progress, it);\n'
  '      /* Round 16700 (downloader): a failed row had no line at all - it kept the row, its Retry chip and nothing else, so\n'
  '         the reason the server gave was stored on the row (it.err) and never shown. It says it now. */\n'
  '      else if (it.status === "error") st.textContent = T(it.err || "The download failed.");',
  'the row status line')

src = once(src,
  'keep = Q.filter(function (it) { return it.status === "waiting" || it.status === "running"; })\n'
  '        .map(function (it) { return { body: it.body, title: it.title || "" }; });',
  'keep = Q.filter(function (it) { return it.status === "waiting" || it.status === "running" || it.status === "error"; })\n'
  '        .map(function (it) { return { body: it.body, title: it.title || "", err: it.status === "error" ? (it.err || "") : "" }; });',
  'the saved rows')

src = once(src,
  'qAddRow16311({ id: ++qSeq, body: row.body, title: row.title || "", status: "waiting", progress: 0 });',
  'qAddRow16311(row && row.err ? { id: ++qSeq, body: row.body, title: row.title || "", status: "error", progress: 0, err: row.err }\n'
  '        : { id: ++qSeq, body: row.body, title: row.title || "", status: "waiting", progress: 0 });',
  'the restored rows')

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
print('prep: a failed queue row says the error it was given, before and after a reload')
PYKQ
if [ ! -f "$GUARD" ]; then
python3 - "$GUARD" <<'PYGQ'
import base64, sys
open(sys.argv[1], 'w', encoding='utf-8').write(base64.b64decode("""Ly8gR1VBUkQtQlVER0VUOiAxMTAgcyAtIG9uZSBib290OiBhIHF1ZXVlIHJvdyB3aG9zZSB0YXNrIGFuc3dlcnMgYW4gZXJyb3IsIHRoZW4gdGhlIHNhbWUg
cm93IGFmdGVyIGEgcmVsb2FkLgovLyBSb3VuZCBOTk5OTiAoZG93bmxvYWRlcik6IGEgZmFpbGVkIHF1ZXVlIHJvdyBzYXlzIHRoZSBlcnJvciBpdCB3YXMg
Z2l2ZW4sIGFuZCBkb2VzIG5vdCBjb21lIGJhY2sgYXMgIldhaXRpbmciLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsK
CnJlcXVpcmUoX19kaXJuYW1lICsgJy9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGNvbnN0IEFQSSA9ICdodHRw
czovL3ZwLWRvd25sb2FkZXIub25yZW5kZXIuY29tJzsKICBjb25zdCBJTkZPID0geyBzdGF0dXM6ICdkb25lJywgcmVzdWx0OiB7IHRpdGxlOiAnQ2xpcCBY
JywgZHVyYXRpb246IDMwLCB1cGxvYWRlcjogJ3gnLCBzaXRlOiAnRml4dHVyZScsIGZvcm1hdHM6IFt7IGlkOiAnYmVzdCcsIGV4dDogJ21wNCcsIGtpbmQ6
ICd2aWRlbythdWRpbycsIGhlaWdodDogNzIwLCB3aWR0aDogMTI4MCwgZnBzOiAzMCwgdGJyOiA5MDAsIHNpemU6IDQwMDAwMDAsIG5vdGU6ICc3MjBwJywg
cHJvdG9jb2w6ICdodHRwcycgfV0sIHN1YnRpdGxlczoge30gfSB9OwogIGxldCBwb2xscyA9IDA7CiAgYXdhaXQgcC5yb3V0ZShBUEkgKyAnLyoqJywgYXN5
bmMgcm91dGUgPT4gewogICAgY29uc3QgcmVxID0gcm91dGUucmVxdWVzdCgpLCB1cmwgPSByZXEudXJsKCksIG1ldGhvZCA9IHJlcS5tZXRob2QoKTsKICAg
IGlmIChtZXRob2QgPT09ICdQT1NUJyAmJiB1cmwuZW5kc1dpdGgoJy90YXNrcycpKSB7CiAgICAgIGxldCBiID0ge307IHRyeSB7IGIgPSBKU09OLnBhcnNl
KHJlcS5wb3N0RGF0YSgpIHx8ICd7fScpOyB9IGNhdGNoIChlKSB7fQogICAgICByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1czogMjAwLCBjb250ZW50
VHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nLCBib2R5OiBKU09OLnN0cmluZ2lmeSh7IGlkOiBiLnR5cGUgPT09ICdpbmZvJyA/ICdpbmZvLTEnIDogJ2RsLTEn
IH0pIH0pOwogICAgfQogICAgaWYgKC9cL3Rhc2tzXC9pbmZvLTEkLy50ZXN0KHVybCkpIHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiAyMDAsIGNv
bnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbicsIGJvZHk6IEpTT04uc3RyaW5naWZ5KElORk8pIH0pOwogICAgaWYgKC9cL3Rhc2tzXC9kbC0xJC8udGVz
dCh1cmwpKSB7IHBvbGxzKys7IHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiA0MDAsIGNvbnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbicsIGJv
ZHk6IEpTT04uc3RyaW5naWZ5KHsgY29kZTogJ3NlcnZlcl9lcnJvcicsIG1lc3NhZ2U6ICd0aGUgc2VydmVyIGNvdWxkIG5vdCBtYWtlIHRoYXQgZmlsZScg
fSkgfSk7IH0KICAgIHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiAyMDAsIGNvbnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbicsIGJvZHk6ICdb
XScgfSk7CiAgfSk7CiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoODAwKTsKICBjb25zdCByb3cgPSAoKSA9PiBwLmV2YWx1YXRl
KCgpID0+IEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI2RsUSBsaScpKS5tYXAobGkgPT4gKGxpLnRleHRDb250ZW50IHx8ICcnKS5y
ZXBsYWNlKC9ccysvZywgJyAnKS50cmltKCkpLmpvaW4oJyB8fCAnKSk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGlmICh3aW5kb3cudnBFeHBhbmRT
ZWN0aW9uKSB3aW5kb3cudnBFeHBhbmRTZWN0aW9uKCdkbCcpOyB9KTsKICBhd2FpdCBwLmxvY2F0b3IoJyNkbFVybCcpLmZpbGwoJ2h0dHBzOi8vdmltZW8u
Y29tLzExMTExMTExMScpOwogIGF3YWl0IHAubG9jYXRvcignI2RsSW5mb0J0bicpLmNsaWNrKCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsK
ICBhd2FpdCBwLmxvY2F0b3IoJyNkbFFWaWRlb0J0bicpLmNsaWNrKHsgZm9yY2U6IHRydWUgfSk7CgogIC8vIHRoZSBzZXJ2ZXIgYW5zd2VycyBldmVyeSBw
b2xsIHdpdGggYW4gZXJyb3I7IHRoZSByb3cgbXVzdCBzdG9wIHByb21pc2luZyBhIHdha2luZyBzZXJ2ZXIgYW5kIG5hbWUgdGhlIGZhaWx1cmUKICBjb25z
dCBzZWVuID0gW107CiAgbGV0IGZhaWxlZE5hbWVkID0gZmFsc2U7CiAgZm9yIChsZXQgaSA9IDA7IGkgPCAxNjsgaSsrKSB7CiAgICBhd2FpdCBwLndhaXRG
b3JUaW1lb3V0KDIwMDApOwogICAgY29uc3QgdCA9IGF3YWl0IHJvdygpOwogICAgaWYgKHNlZW5bc2Vlbi5sZW5ndGggLSAxXSAhPT0gdCkgc2Vlbi5wdXNo
KHQpOwogICAgaWYgKHBvbGxzID49IDEgJiYgL2Vycm9yfGZhaWxlZHxjb3VsZCBub3R8ZGlkIG5vdHxUcnkgYWdhaW4vaS50ZXN0KHQpKSB7IGZhaWxlZE5h
bWVkID0gdHJ1ZTsgYnJlYWs7IH0KICB9CiAgY29uc29sZS5sb2coJ3JvdyBsaW5lcyAnICsgSlNPTi5zdHJpbmdpZnkoc2VlbikgKyAnIHBvbGxzPScgKyBw
b2xscyk7CiAgLy8gVGhlIHBvbGwgaGFzIHRvIGhhcHBlbiBhdCBhbGw7IGEgc2VydmVyIHRoYXQgYW5zd2VycyBhbiBlcnJvciBlbmRzIGl0IHRoZXJlLCB3
aGljaCBpcyB0aGUgcG9pbnQgb2YgdGhlIHJvdW5kLgogIGFzc2VydC5vayhwb2xscyA+PSAxLCAndGhlIHJvdyBwb2xsZWQgdGhlIHRhc2s6ICcgKyBwb2xs
cyk7CiAgY29uc3QgcHJvbWlzZSA9IHNlZW4uc2xpY2UoLTEpWzBdIHx8ICcnOwogIGFzc2VydC5lcXVhbCgvV2FraW5nIHVwIHRoZSBmcmVlIHNlcnZlci8u
dGVzdChwcm9taXNlKSwgZmFsc2UsICdhIHJvdyB3aG9zZSB0YXNrIGFuc3dlcmVkIGFuIGVycm9yIGRvZXMgbm90IHByb21pc2UgYSB3YWtpbmcgc2VydmVy
OiAnICsgSlNPTi5zdHJpbmdpZnkoc2VlbikpOwogIGFzc2VydC5vayhmYWlsZWROYW1lZCwgJ3RoZSByb3cgbmFtZXMgdGhlIGZhaWx1cmUgaXQgd2FzIGdp
dmVuOiAnICsgSlNPTi5zdHJpbmdpZnkoc2VlbikpOwoKICAvLyBhbmQgYWZ0ZXIgYSByZWxvYWQgaXQgaXMgc3RpbGwgYSBmYWlsZWQgcm93LCBub3Qgb25l
IHdhaXRpbmcgdG8gcnVuCiAgYXdhaXQgcC5yZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1l
b3V0KDQwMDApOwogIGNvbnN0IGFmdGVyID0gYXdhaXQgcm93KCk7CiAgY29uc29sZS5sb2coJ2FmdGVyIHJlbG9hZCAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0
ZXIpKTsKICBhc3NlcnQuZXF1YWwoL1dhaXRpbmcvLnRlc3QoYWZ0ZXIpLCBmYWxzZSwgJ2EgZmFpbGVkIHRhc2sgZG9lcyBub3QgY29tZSBiYWNrIGFzIFdh
aXRpbmc6ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwogIGFzc2VydC5vaygvZXJyb3J8ZmFpbGVkfGNvdWxkIG5vdHxkaWQgbm90fFRyeSBhZ2Fpbi9p
LnRlc3QoYWZ0ZXIpLCAndGhlIHJlc3RvcmVkIHJvdyBzdGlsbCBuYW1lcyB0aGUgZmFpbHVyZTogJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyKSk7CiAgY29u
c29sZS5sb2coJ1BBU1MgYSBmYWlsZWQgcXVldWUgcm93IHNheXMgdGhlIGVycm9yIGl0IHdhcyBnaXZlbiwgYmVmb3JlIGFuZCBhZnRlciBhIHJlbG9hZCcp
Owp9KS5jYXRjaChlcnJvciA9PiB7IGNvbnNvbGUuZXJyb3IoZXJyb3IubWVzc2FnZSA/IGVycm9yLm1lc3NhZ2Uuc3BsaXQoJ1xuJylbMF0gOiBlcnJvcik7
IHByb2Nlc3MuZXhpdENvZGUgPSAxOyB9KTsK""").decode('utf-8'))
print('prep: wrote ' + sys.argv[1])
PYGQ
fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-2\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
python3 scripts/mkpatch.py "/tmp/module-$N-queue-error.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-queue-error.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD $PREP"
echo "delete $OLDB"
echo "patch /tmp/module-$N-queue-error.py"
