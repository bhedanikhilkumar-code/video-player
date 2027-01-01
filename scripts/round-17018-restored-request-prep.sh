#!/bin/sh
# Round 17018 (downloader): a restored row asks for the file it describes - the store keeps the whole request.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=17018
GUARD="tests/round$N-a-restored-row-asks-for-the-file-it-describes.browser.cjs"
PREP="scripts/round-$N-restored-request-prep.sh"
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
if 'Round 17018 (downloader)' in src:
    sweep(old); print('prep: the store already keeps the request'); raise SystemExit(0)

SAVE_OLD = '    a.push({ file: it.file, name: it.name || "", title: it.title || "", kind: b.kind || "", url: b.url || "", codec: b.codec || "", quality: b.quality || "",'
SAVE_NEW = ('    /* Round 17018 (downloader): the store kept the row, not the request that made its file - no type, no from/to, no\n'
            '       format, no mux, no vformat, no tags. A row restored from it and restarted posted {kind,url,codec,quality}: measured\n'
            '       on the base tree, a queued 0-3 cut came back after a reload and "Download again" asked the server for the untrimmed\n'
            '       source, in a body with no type at all. The whole request travels with the row now. */\n'
            + SAVE_OLD + ' req: b,')
if src.count(SAVE_OLD) != 1:
    raise SystemExit('prep: REFUSED - the store push matched ' + str(src.count(SAVE_OLD)) + ' time(s), not once')
src = src.replace(SAVE_OLD, SAVE_NEW, 1)

REST_OLD = '        body: { kind: x.kind || "video", url: x.url || x.file, codec: x.codec || "", quality: x.quality || "" },'
REST_NEW = ('        /* Round 17018 (downloader): a row stored before this round has no request, so it gets one that at least carries the\n'
            '           type the server dispatches on; a row stored since carries its own request back, range and format included. */\n'
            '        body: (x.req && typeof x.req === "object") ? Object.assign({ type: "download" }, x.req) : { type: "download", kind: x.kind || "video", url: x.url || x.file, codec: x.codec || "", quality: x.quality || "" },')
if src.count(REST_OLD) != 1:
    raise SystemExit('prep: REFUSED - the restore body matched ' + str(src.count(REST_OLD)) + ' time(s), not once')
src = src.replace(REST_OLD, REST_NEW, 1)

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
print('prep: the store keeps the whole request and the restored row posts it back')
PYKQ
if [ ! -f "$GUARD" ]; then
python3 - "$GUARD" <<'PYGQ'
import base64, sys
open(sys.argv[1], 'w', encoding='utf-8').write(base64.b64decode("""Ly8gR1VBUkQtQlVER0VUOiAxODAgcyAtIG9uZSBib290LCBvbmUgcXVldWVkIHRyaW1tZWQgZG93bmxvYWQgdG8gZG9uZSwgb25lIHJlbG9hZCwgb25lIGNoaXAgcHJlc3M7IG1lYXN1cmVkIH41MCBzIGEgcGFzcwovLyBhbmQgaXQgcnVucyB0d2ljZSAoZmluZSBwb2ludGVyLCB0aGVuIHRoZSBoYXJuZXNzJ3MgY29hcnNlLXBvaW50ZXIgcGFzcykuCi8vIFJ1bjogbm9kZSB0ZXN0cy9yb3VuZDE3MDE4LWEtcmVzdG9yZWQtcm93LWFza3MtZm9yLXRoZS1maWxlLWl0LWRlc2NyaWJlcy5icm93c2VyLmNqcwovLyBSb3VuZCAxNzAxOCAoZG93bmxvYWRlcik6IGEgZmluaXNoZWQgcm93IGlzIGtlcHQgaW4gdnAtZGwtZG9uZS52MSBhbmQgY29tZXMgYmFjayBhZnRlciBhIHJlbG9hZC4gVGhlIHN0b3JlIGtlcHQgdGhlIHJvdydzCi8vIGZpbGUsIG5hbWUsIHRpdGxlLCBraW5kLCB1cmwsIGNvZGVjIGFuZCBxdWFsaXR5LCBidXQgbm90IHRoZSByZXF1ZXN0IHRoYXQgbWFkZSB0aGUgZmlsZSAtIG5vIGZyb20vdG8sIG5vIGZvcm1hdCwgbm8gbXV4LAovLyBubyB2Zm9ybWF0LCBubyB0YWdzLiBXaGVuIHRoZSBrZXB0IGZpbGUgaGFkIGV4cGlyZWQgdGhlIHJvdyBvZmZlcmVkICJEb3dubG9hZCBhZ2FpbiIsIGFuZCB0aGF0IGNoaXAgcmUtcG9zdHMgdGhlIHJvdydzCi8vIGJvZHk6IHNvIGEgcGVyc29uIHdobyBoYWQgYXNrZWQgZm9yIGEgMyBzIGN1dCwgcmVsb2FkZWQsIGFuZCBwcmVzc2VkIERvd25sb2FkIGFnYWluIGFza2VkIHRoZSBzZXJ2ZXIgZm9yIHRoZSBVTlRSSU1NRUQKLy8gc291cmNlLCBhbmQgdGhlIHJvdyBzdGlsbCBjYWxsZWQgdGhlIHJlc3VsdCBieSB0aGUgc2FtZSBuYW1lLiBNZWFzdXJlZCBiZWZvcmUgcGlubmluZzogd2l0aCB0aGUgYmFzZSB0cmVlIHRoZSByZS1wb3N0Ci8vIGJvZHkgaXMgeyJ0eXBlIjoiZG93bmxvYWQiLCJ1cmwiOi4uLiwia2luZCI6InZpZGVvIn0gYW5kIHRoZSBzZXJ2ZXIgYW5zd2VycyB3aXRoIHRoZSB3aG9sZSBjbGlwLgovLwovLyBUaGUgZ3VhcmQgaG9sZHMgdGhlIHJlcXVlc3QsIG5vdCB0aGUgcGl4ZWxzOiB0aGUgcm93IHRoYXQgY29tZXMgYmFjayBtdXN0IGFzayBmb3IgdGhlIGZpbGUgaXQgZGVzY3JpYmVzLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKCnJlcXVpcmUoX19kaXJuYW1lICsgJy9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGNvbnN0IEFQSSA9ICdodHRwczovL3ZwLWRvd25sb2FkZXIub25yZW5kZXIuY29tJzsKICBjb25zdCBJTkZPID0geyBzdGF0dXM6ICdkb25lJywgcmVzdWx0OiB7IHRpdGxlOiAnQ2xpcCcsIGR1cmF0aW9uOiA1LCB1cGxvYWRlcjogJ3gnLCBzaXRlOiAnRml4dHVyZScsIGZvcm1hdHM6IFt7IGlkOiAnYmVzdCcsIGV4dDogJ21wNCcsIGtpbmQ6ICd2aWRlbythdWRpbycsIGhlaWdodDogMTA4MCwgd2lkdGg6IDE5MjAsIGZwczogMzAsIHRicjogOTAwLCBzaXplOiAyODQ4MjA4LCBub3RlOiAnMTA4MHAnLCBwcm90b2NvbDogJ2h0dHBzJyB9XSwgc3VidGl0bGVzOiB7fSB9IH07CiAgY29uc3QgYnl0ZXMgPSBCdWZmZXIuZnJvbSgnTScpOwogIGxldCBuID0gMCwgZmlsZUdvbmUgPSBmYWxzZSwgc3RhcnRzID0gW107CiAgYXdhaXQgcC5yb3V0ZShBUEkgKyAnLyoqJywgYXN5bmMgKHJvdXRlKSA9PiB7CiAgICBjb25zdCByZXEgPSByb3V0ZS5yZXF1ZXN0KCksIHVybCA9IHJlcS51cmwoKSwgbWV0aG9kID0gcmVxLm1ldGhvZCgpOwogICAgaWYgKG1ldGhvZCA9PT0gJ1BPU1QnICYmIHVybC5lbmRzV2l0aCgnL3Rhc2tzJykpIHsKICAgICAgbGV0IGIgPSB7fTsgdHJ5IHsgYiA9IEpTT04ucGFyc2UocmVxLnBvc3REYXRhKCkgfHwgJ3t9Jyk7IH0gY2F0Y2ggKGUpIHt9CiAgICAgIGlmIChiLnR5cGUgPT09ICdpbmZvJykgcmV0dXJuIHJvdXRlLmZ1bGZpbGwoeyBzdGF0dXM6IDIwMCwgY29udGVudFR5cGU6ICdhcHBsaWNhdGlvbi9qc29uJywgYm9keTogSlNPTi5zdHJpbmdpZnkoeyBpZDogJ2luZm8tMScgfSkgfSk7CiAgICAgIHN0YXJ0cy5wdXNoKGIpOwogICAgICBuKys7CiAgICAgIHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiAyMDAsIGNvbnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbicsIGJvZHk6IEpTT04uc3RyaW5naWZ5KHsgaWQ6ICdkbC0nICsgbiB9KSB9KTsKICAgIH0KICAgIGlmICgvXC90YXNrc1wvaW5mby0xJC8udGVzdCh1cmwpKSByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1czogMjAwLCBjb250ZW50VHlwZTogJ2FwcGxpY2F0aW9uL2pzb24nLCBib2R5OiBKU09OLnN0cmluZ2lmeShJTkZPKSB9KTsKICAgIGlmICgvXC90YXNrc1wvZGwtXGQrJC8udGVzdCh1cmwpKSB7CiAgICAgIGNvbnN0IGlkID0gdXJsLnNwbGl0KCcvJykucG9wKCk7CiAgICAgIHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiAyMDAsIGNvbnRlbnRUeXBlOiAnYXBwbGljYXRpb24vanNvbicsIGJvZHk6IEpTT04uc3RyaW5naWZ5KHsgc3RhdHVzOiAnZG9uZScsIHByb2dyZXNzOiAxMDAsIHBoYXNlOiAnZG93bmxvYWQnLCBmaWxlOiAnL2ZpbGVzLycgKyBpZCwgbmFtZTogJ2NsaXAubXA0Jywgc2l6ZTogYnl0ZXMubGVuZ3RoLCBieXRlczogYnl0ZXMubGVuZ3RoIH0pIH0pOwogICAgfQogICAgaWYgKC9cL2ZpbGVzXC8vLnRlc3QodXJsKSkgewogICAgICBpZiAoZmlsZUdvbmUpIHJldHVybiByb3V0ZS5mdWxmaWxsKHsgc3RhdHVzOiA0MDQsIGNvbnRlbnRUeXBlOiAndGV4dC9odG1sJywgYm9keTogJ2dvbmUnIH0pOwogICAgICByZXR1cm4gcm91dGUuZnVsZmlsbCh7IHN0YXR1czogMjAwLCBjb250ZW50VHlwZTogJ3ZpZGVvL21wNCcsIGJvZHk6IGJ5dGVzIH0pOwogICAgfQogICAgcmV0dXJuIHJvdXRlLmZ1bGZpbGwoeyBzdGF0dXM6IDIwMCwgY29udGVudFR5cGU6ICdhcHBsaWNhdGlvbi9qc29uJywgYm9keTogJ1tdJyB9KTsKICB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg4MDApOwogIGNvbnN0IHJvd3MgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI2RsUSBsaScpKS5tYXAoKGxpKSA9PiAobGkudGV4dENvbnRlbnQgfHwgJycpLnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKSkpOwoKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgaWYgKHdpbmRvdy52cEV4cGFuZFNlY3Rpb24pIHdpbmRvdy52cEV4cGFuZFNlY3Rpb24oJ2RsJyk7IH0pOwogIGF3YWl0IHAubG9jYXRvcignI2RsVXJsJykuZmlsbCgnaHR0cHM6Ly92aW1lby5jb20vMTUxNTE1MTUxJyk7CiAgYXdhaXQgcC5sb2NhdG9yKCcjZGxJbmZvQnRuJykuY2xpY2soKTsKICBmb3IgKGxldCBpID0gMDsgaSA8IDEwOyBpKyspIHsgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOyBjb25zdCBzID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiAoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RsU3RhdHVzJykgfHwge30pLnRleHRDb250ZW50IHx8ICcnKTsgaWYgKHMgJiYgIS9DaGVja2luZ3xXYWtpbmd8cmVhZGluZy9pLnRlc3QocykpIGJyZWFrOyB9CiAgLy8gdGhlIGN1dCB0aGUgcGVyc29uIGFza2VkIGZvciwgdGhlbiBxdWV1ZSBpdAogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBmID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RsRnJvbScpLCB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2RsVG8nKTsgaWYgKGYpIGYudmFsdWUgPSAnMCc7IGlmICh0KSB0LnZhbHVlID0gJzMnOyB9KTsKICBhd2FpdCBwLmxvY2F0b3IoJyNkbFFWaWRlb0J0bicpLmNsaWNrKHsgZm9yY2U6IHRydWUgfSk7CiAgZm9yIChsZXQgaSA9IDA7IGkgPCAzMDsgaSsrKSB7IGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNTAwKTsgY29uc3QgciA9IGF3YWl0IHJvd3MoKTsgaWYgKHIuc29tZSgodCkgPT4gL1NhdmUvLnRlc3QodCkpKSBicmVhazsgfQogIGNvbnN0IGZpcnN0ID0gc3RhcnRzLmZpbHRlcigoYikgPT4gYi50eXBlID09PSAnZG93bmxvYWQnKTsKICBhc3NlcnQuZXF1YWwoZmlyc3QubGVuZ3RoID49IDEsIHRydWUsICdwcmVtaXNlOiB0aGUgcXVldWVkIHJvdyBhc2tlZCB0aGUgc2VydmVyIGZvciBhIGRvd25sb2FkOiAnICsgSlNPTi5zdHJpbmdpZnkoc3RhcnRzKSk7CiAgYXNzZXJ0LmVxdWFsKGZpcnN0WzBdLmZyb20sIDAsICdwcmVtaXNlOiB0aGUgcXVldWVkIHJlcXVlc3QgY2FycmllZCB0aGUgcmFuZ2UgZnJvbTogJyArIEpTT04uc3RyaW5naWZ5KGZpcnN0WzBdKSk7CiAgYXNzZXJ0LmVxdWFsKGZpcnN0WzBdLnRvLCAzLCAncHJlbWlzZTogdGhlIHF1ZXVlZCByZXF1ZXN0IGNhcnJpZWQgdGhlIHJhbmdlIHRvOiAnICsgSlNPTi5zdHJpbmdpZnkoZmlyc3RbMF0pKTsKICBjb25zdCBzdG9yZWQgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1kbC1kb25lLnYxJykpOwogIGFzc2VydC5vayhzdG9yZWQgJiYgLyJmaWxlIi8udGVzdChzdG9yZWQpLCAncHJlbWlzZTogdGhlIGZpbmlzaGVkIHJvdyBpcyBpbiB0aGUgc3RvcmUgYSByZWxvYWQgcmVhZHM6ICcgKyBKU09OLnN0cmluZ2lmeShzdG9yZWQpKTsKICBjb25zdCBrZXB0ID0gSlNPTi5wYXJzZShzdG9yZWQpLnBvcCgpOwogIGFzc2VydC5lcXVhbChrZXB0LnJlcSAmJiBrZXB0LnJlcS5mcm9tLCAwLCAndGhlIHN0b3JlIGtlZXBzIHRoZSByZXF1ZXN0IHRoYXQgbWFkZSB0aGUgZmlsZSAoZnJvbSk6ICcgKyBKU09OLnN0cmluZ2lmeShrZXB0KSk7CiAgYXNzZXJ0LmVxdWFsKGtlcHQucmVxICYmIGtlcHQucmVxLnRvLCAzLCAndGhlIHN0b3JlIGtlZXBzIHRoZSByZXF1ZXN0IHRoYXQgbWFkZSB0aGUgZmlsZSAodG8pOiAnICsgSlNPTi5zdHJpbmdpZnkoa2VwdCkpOwogIGFzc2VydC5lcXVhbChrZXB0LnJlcSAmJiBrZXB0LnJlcS50eXBlLCAnZG93bmxvYWQnLCAnYW5kIHRoZSB0eXBlIHRoZSBzZXJ2ZXIgZGlzcGF0Y2hlcyBvbjogJyArIEpTT04uc3RyaW5naWZ5KGtlcHQpKTsKCiAgLy8gdGhlIGtlcHQgZmlsZSBoYXMgZXhwaXJlZCBieSB0aGUgdGltZSB0aGUgcGVyc29uIGNvbWVzIGJhY2sKICBmaWxlR29uZSA9IHRydWU7IHN0YXJ0cyA9IFtdOwogIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnbG9hZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgaWYgKHdpbmRvdy52cEV4cGFuZFNlY3Rpb24pIHdpbmRvdy52cEV4cGFuZFNlY3Rpb24oJ2RsJyk7IH0pOwogIGxldCBjaGlwID0gcC5sb2NhdG9yKCcjZGxRIGJ1dHRvbltkYXRhLXFraW5kPSJhZ2FpbiJdJyk7CiAgZm9yIChsZXQgaSA9IDA7IGkgPCAyMDsgaSsrKSB7IGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNjAwKTsgaWYgKGF3YWl0IGNoaXAuY291bnQoKSkgYnJlYWs7IH0KICBhc3NlcnQuZXF1YWwoYXdhaXQgY2hpcC5jb3VudCgpLCAxLCAncHJlbWlzZTogdGhlIHJlc3RvcmVkIHJvdyBvZmZlcnMgRG93bmxvYWQgYWdhaW4gb25jZSBpdHMgZmlsZSBpcyBnb25lOyByb3dzPScgKyBKU09OLnN0cmluZ2lmeShhd2FpdCByb3dzKCkpKTsKICAvLyB0aGUgY2FyZCdzIG93biByZXN1bWUgcmVjb3JkIHdvdWxkIGxldCB0aGUgcm93IGFkb3B0IHRoZSBvbGQgdGFzayBpbnN0ZWFkIG9mIGFza2luZyBhZ2Fpbi4gQSBwZXJzb24gY29taW5nIGJhY2sgdG8gYQogIC8vIGZpbGUgdGhlIHNlcnZlciBoYXMgZHJvcHBlZCBoYXMgbm8gbGl2ZSB0YXNrIHRvIGFkb3B0LCBzbyB0aGUgcmVjb3JkIGdvZXMgLSBjbGVhcmVkIGhlcmUsIGFmdGVyIHRoZSByZWxvYWQgaGFzIGZpbmlzaGVkCiAgLy8gd3JpdGluZyBpdCwgYmVjYXVzZSB0aGUgcmVzdW1lIHdyaXRlcyBpdCBvbiBsb2FkIGFuZCBhIGNsZWFyIGJlZm9yZSB0aGF0IG9ubHkgcHV0cyBpdCBiYWNrLgogIC8vIE9uZSBzdGVwIGluc2lkZSB0aGUgcGFnZTogdGhlIHJvdyByZS1yZW5kZXJzIG9uIGV2ZXJ5IHBvbGwsIHNvIGEgbG9jYXRvciBjbGljayBjYW4gbGFuZCBvbiBhIG5vZGUgdGhlIG5leHQgcGFpbnQgaGFzCiAgLy8gYWxyZWFkeSByZXBsYWNlZC4gTWVhc3VyZWQgaW4gYSBsYW5kaW5nJ3Mgb3duIHJ1biBvbiBhIGxvYWRlZCBib3g6IHRoZSBjbGljayBkaWQgbm90aGluZyBhbmQgdGhlIHJvdyBuZXZlciBhc2tlZC4KICBjb25zdCBwcmVzc2VkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICB0cnkgeyBsb2NhbFN0b3JhZ2UucmVtb3ZlSXRlbSgndnAtZGwtdGFzay52MScpOyB9IGNhdGNoIChlKSB7fQogICAgY29uc3QgYiA9IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3IoJyNkbFEgYnV0dG9uW2RhdGEtcWtpbmQ9ImFnYWluIl0nKTsKICAgIGlmIChiKSBiLmNsaWNrKCk7CiAgICByZXR1cm4gISFiOwogIH0pOwogIGFzc2VydC5lcXVhbChwcmVzc2VkLCB0cnVlLCAndGhlIHJlc3RvcmVkIHJvd1wncyBEb3dubG9hZCBhZ2FpbiBpcyB0aGVyZSB0byBwcmVzcycpOwogIGZvciAobGV0IGkgPSAwOyBpIDwgMzA7IGkrKykgeyBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDUwMCk7IGlmIChzdGFydHMuc29tZSgoYikgPT4gYi50eXBlID09PSAnZG93bmxvYWQnKSkgYnJlYWs7IH0KICBjb25zdCBhZ2FpbiA9IHN0YXJ0cy5maWx0ZXIoKGIpID0+IGIudHlwZSA9PT0gJ2Rvd25sb2FkJyk7CiAgY29uc29sZS5sb2coJ3JlLXBvc3QgYm9keT0nICsgSlNPTi5zdHJpbmdpZnkoYWdhaW5bMF0gfHwgbnVsbCkpOwogIGFzc2VydC5vayhhZ2Fpbi5sZW5ndGggPj0gMSwgJ3RoZSByZXN0b3JlZCByb3cgYXNrcyB0aGUgc2VydmVyIGZvciB0aGUgZmlsZSBhZ2FpbjogJyArIEpTT04uc3RyaW5naWZ5KHN0YXJ0cykpOwogIGFzc2VydC5lcXVhbChhZ2FpblswXS5mcm9tLCAwLCAndGhlIHJvdyB0aGF0IGRlc2NyaWJlcyBhIGN1dCBhc2tzIGZvciB0aGUgY3V0IGFnYWluIChmcm9tKTogJyArIEpTT04uc3RyaW5naWZ5KGFnYWluWzBdKSk7CiAgYXNzZXJ0LmVxdWFsKGFnYWluWzBdLnRvLCAzLCAndGhlIHJvdyB0aGF0IGRlc2NyaWJlcyBhIGN1dCBhc2tzIGZvciB0aGUgY3V0IGFnYWluICh0byk6ICcgKyBKU09OLnN0cmluZ2lmeShhZ2FpblswXSkpOwogIGNvbnNvbGUubG9nKCdQQVNTIHJvdW5kMTcwMTg6IGEgcmVzdG9yZWQgcm93IGFza3MgZm9yIHRoZSBmaWxlIGl0IGRlc2NyaWJlcyAnICsgSlNPTi5zdHJpbmdpZnkoYWdhaW5bMF0pKTsKfSkuY2F0Y2goKGUpID0+IHsgY29uc29sZS5lcnJvcihlLm1lc3NhZ2UgPyBlLm1lc3NhZ2Uuc3BsaXQoJ1xuJylbMF0gOiBlKTsgcHJvY2Vzcy5leGl0Q29kZSA9IDE7IH0pOwo=""").decode('utf-8'))
print('prep: wrote ' + sys.argv[1])
PYGQ
fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-2\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-restored-request.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "$PREP" >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
printf 'BASEFILE_41 = "package.json %s"\nDECLARATIONS_ONLY_41 = "package.json"\n' "$PKGSHA" >> "/tmp/module-$N-restored-request.py"
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_42 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-restored-request.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD $PREP"
echo "delete $OLDB"
echo "patch /tmp/module-$N-restored-request.py"
