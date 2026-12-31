#!/bin/sh
# Round 16949 (downloader): a phone is not told to press Alt+Z - the replaced-file line follows the pointer.
set -e
cd "${VP_REPO:-$PWD}"
export PYTHONDONTWRITEBYTECODE=1
N=16949
GUARD="tests/round$N-a-phone-is-not-told-to-press-alt-z.browser.cjs"
PREP="scripts/round-$N-tap-undo-prep.sh"
[ -f "$PREP" ] || cp "$0" "$PREP"
chmod -R u+w tests/fixtures 2>/dev/null || true
git reset --hard --quiet HEAD
OLDB=$(git ls-files 'app-1.*.js')
python3 - "$N" <<'PYKQ'
import hashlib, os, re, sys
html = open('index.html', encoding='utf-8').read()
m = re.search(r'app-1\.([0-9a-f]{10})\.js', html)
if not m:
    raise SystemExit('prep: index.html names no app-1 bundle')
old = 'app-1.' + m.group(1) + '.js'
src = open(old, encoding='utf-8', newline='').read()
def sweep(named):
    for f in sorted(os.listdir('.')):
        if not re.match(r'app-1\.[0-9a-f]{10}\.js$', f) or f == named:
            continue
        os.remove(f); print('prep: removed stray ' + f)
if 'vpOfferByPointer16949' in src:
    sweep(old); print('prep: the offer already follows the pointer'); raise SystemExit(0)

HELPER = """    /* Round 16949 (downloader): the replaced-file offer named a keyboard key to every device. Measured on a coarse-pointer
       phone at 390x844: play a file, pick a text file, and the line said "press Alt+Z to bring it back" with an Undo chip on
       screen and no key to press. Round 16530 fixed the same lie in the removal note; these two lines are the twin path it
       left. The offer now follows the pointer: a finger is asked for the tap the chip already gives, a keyboard gets the key. */
    function vpOfferByPointer16949(fine, coarse) { try { return (window.matchMedia && window.matchMedia("(pointer:coarse)").matches) ? coarse : fine; } catch (e) { return fine; } }
"""
ANCHOR = '    function notMediaLine8660() {'
if src.count(ANCHOR) != 1:
    raise SystemExit('prep: REFUSED - the not-media function matched ' + str(src.count(ANCHOR)) + ' time(s), not once')
src = src.replace(ANCHOR, HELPER + ANCHOR, 1)

TAIL_OLD = 'The file that was playing was replaced - press Alt+Z to bring it back.'
TAIL_NEW = 'The file that was playing was replaced - tap Undo to put it back.'

PAIRS = [
    ('This file is not a video or audio file. Choose a media file. ' + TAIL_OLD,
     'This file is not a video or audio file. Choose a media file. ' + TAIL_NEW),
    ('This file is empty (0 bytes). Choose another file. ' + TAIL_OLD,
     'This file is empty (0 bytes). Choose another file. ' + TAIL_NEW),
]
for fine, coarse in PAIRS:
    call_old = 'vpReplaceSentence9075("' + fine + '"'
    call_new = 'vpReplaceSentence9075(vpOfferByPointer16949("' + fine + '", "' + coarse + '")'
    if src.count(call_old) != 1:
        raise SystemExit('prep: REFUSED - the offer call matched ' + str(src.count(call_old)) + ' time(s), not once: ' + fine[:40])
    src = src.replace(call_old, call_new, 1)

lines = src.split('\n')
out = []
added = 0
for ln in lines:
    out.append(ln)
    for fine, coarse in PAIRS:
        if ('"' + fine + '":') in ln:
            row = ln.replace(TAIL_OLD, TAIL_NEW).replace('Alt+Z \u0926\u092c\u093e\u090f\u0902', 'Undo \u0926\u092c\u093e\u090f\u0902').replace('Alt+Z \u0aa6\u0aac\u0abe\u0ab5\u0acb', 'Undo \u0aa6\u0aac\u0abe\u0ab5\u0acb')
            if row == ln:
                raise SystemExit('prep: REFUSED - the dictionary row for the coarse sentence came out unchanged: ' + fine[:40])
            out.append(row); added += 1
if added != 2:
    raise SystemExit('prep: REFUSED - ' + str(added) + ' dictionary row(s) added, wanted 2')
src = '\n'.join(out)

data = src.encode('utf-8')
new = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
if new != old:
    open(new, 'wb').write(data)
    os.remove(old)
    html = html.replace(old, new, 1)
    open('index.html', 'w', encoding='utf-8', newline='\n').write(html)
    man = open('scripts/bundles.manifest', encoding='utf-8').read()
    man = re.sub(r'^app-1\.[0-9a-f]{10}\.js [0-9a-f]{10}$', new + ' ' + new.split('.')[1], man, count=1, flags=re.M)
    open('scripts/bundles.manifest', 'w', encoding='utf-8', newline='\n').write(man)
sweep(new)
print('prep: ' + old + ' -> ' + new)
print('prep: the replaced-file offer follows the pointer, in both lines, with its Hindi and Gujarati rows')
PYKQ

python3 - <<'PY12731'
p = 'tests/round12731-lane13-the-not-media-line-does-not-invent-a-replaced-file.browser.cjs'
s = open(p, encoding='utf-8').read()
OLD = "const OFFER = 'This file is not a video or audio file. Choose a media file. The file that was playing was replaced - press Alt+Z to bring it back.';"
NEW = ("// Round 16949 (downloader): the offer follows the pointer now, so this guard reads the sentence its own pass is owed:\n"
       "// a coarse-pointer phone is asked for the tap the chip gives, a keyboard is still told the key.\n"
       "const OFFER_FINE = 'This file is not a video or audio file. Choose a media file. The file that was playing was replaced - press Alt+Z to bring it back.';\n"
       "const OFFER_COARSE = 'This file is not a video or audio file. Choose a media file. The file that was playing was replaced - tap Undo to put it back.';\n"
       "let OFFER = OFFER_FINE;")
if s.count(OLD) != 1:
    raise SystemExit('prep: REFUSED - 12731s offer constant matched ' + str(s.count(OLD)) + ' time(s), not once')
s = s.replace(OLD, NEW, 1)
SEAT = "  await p.setViewportSize({ width: 390, height: 844 });\n  await boot();\n  await p.waitForTimeout(1200);\n"
if s.count(SEAT) != 1:
    raise SystemExit('prep: REFUSED - 12731s boot block matched ' + str(s.count(SEAT)) + ' time(s), not once')
s = s.replace(SEAT, SEAT + "  OFFER = (await p.evaluate(() => matchMedia('(pointer:coarse)').matches)) ? OFFER_COARSE : OFFER_FINE;\n", 1)
open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('prep: 12731 reads the offer its own pointer is owed')
PY12731

if [ ! -f "$GUARD" ]; then
python3 - "$GUARD" <<'PYGQ'
import base64, sys
open(sys.argv[1], 'w', encoding='utf-8').write(base64.b64decode("""Ly8gR1VBUkQtQlVER0VUOiAxNTAgcyAtIG9uZSBib290IGF0IGEgcGhvbmUgd2lkdGgsIG9uZSB3YXYgcGxheWVkLCBvbmUgdGV4dCBwaWNrLCBvbmUgcmVhZDsgbWVhc3VyZWQgfjM1IHMgYSBwYXNzIGFuZCBpdAovLyBydW5zIHR3aWNlIChmaW5lIHBvaW50ZXIsIHRoZW4gdGhlIGhhcm5lc3MncyBjb2Fyc2UtcG9pbnRlciBwYXNzKS4KLy8gUnVuOiBub2RlIHRlc3RzL3JvdW5kMTY5NDktYS1waG9uZS1pcy1ub3QtdG9sZC10by1wcmVzcy1hbHQtei5icm93c2VyLmNqcwovLyBSb3VuZCAxNjk0OSAoZG93bmxvYWRlcik6IHRoZSBub3QtbWVkaWEgbGluZSBhbmQgdGhlIGVtcHR5LWZpbGUgbGluZSBib3RoIG9mZmVyZWQgInByZXNzIEFsdCtaIHRvIGJyaW5nIGl0IGJhY2siIG9uIGV2ZXJ5Ci8vIGRldmljZS4gTWVhc3VyZWQgb24gYSBjb2Fyc2UtcG9pbnRlciBwaG9uZSBhdCAzOTB4ODQ0OiBwbGF5IGEgd2F2LCBwaWNrIGEgdGV4dCBmaWxlLCBhbmQgdGhlIGxpbmUgcmVhZHMgIlRoZSBmaWxlIHRoYXQgd2FzCi8vIHBsYXlpbmcgd2FzIHJlcGxhY2VkIC0gcHJlc3MgQWx0K1ogdG8gYnJpbmcgaXQgYmFjayIgd2l0aCBhbiBVbmRvIGNoaXAgb24gc2NyZWVuIGFuZCBubyBrZXkgdG8gcHJlc3MuIFJvdW5kIDE2NTMwIGZpeGVkCi8vIHRoZSBzYW1lIGxpZSBpbiB0aGUgcmVtb3ZhbCBub3RlOyB0aGVzZSB0d28gbGluZXMgYXJlIHRoZSB0d2luIHBhdGggaXQgbGVmdC4KLy8KLy8gVGhlIGd1YXJkIGhvbGRzIHRoZSBjbGFpbSBpbiBib3RoIHBhc3Nlczogd2hlcmUgdGhlIHBvaW50ZXIgaXMgYSBmaW5nZXIgdGhlIGxpbmUgYXNrcyBmb3IgYSB0YXAgYW5kIG5ldmVyIG5hbWVzIEFsdCtaOwovLyB3aGVyZSB0aGVyZSBpcyBhIGtleWJvYXJkIHRoZSBrZXkgaXMgc3RpbGwgbmFtZWQsIHNvIHRoZSBzZW50ZW5jZSBzdGlsbCB0ZWxscyBhIGRlc2sgdXNlciB3aGF0IHRvIHByZXNzLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcHJvY2Vzcy5jaGRpcihyZXF1aXJlKCdub2RlOnBhdGgnKS5qb2luKF9fZGlybmFtZSwgJy4uJykpOwoKY29uc3QgSEVBRCA9ICdUaGlzIGZpbGUgaXMgbm90IGEgdmlkZW8gb3IgYXVkaW8gZmlsZS4gQ2hvb3NlIGEgbWVkaWEgZmlsZS4gVGhlIGZpbGUgdGhhdCB3YXMgcGxheWluZyB3YXMgcmVwbGFjZWQgLSAnOwpjb25zdCBGSU5FID0gSEVBRCArICdwcmVzcyBBbHQrWiB0byBicmluZyBpdCBiYWNrLic7CmNvbnN0IENPQVJTRSA9IEhFQUQgKyAndGFwIFVuZG8gdG8gcHV0IGl0IGJhY2suJzsKCmZ1bmN0aW9uIHdhdihzZWNvbmRzLCBmcmVxKSB7CiAgY29uc3QgcmF0ZSA9IDgwMDAsIGNoID0gMSwgYml0cyA9IDE2OwogIGNvbnN0IGRhdGEgPSBCdWZmZXIuYWxsb2MocmF0ZSAqIHNlY29uZHMgKiAyKTsKICBmb3IgKGxldCBpID0gMDsgaSA8IHJhdGUgKiBzZWNvbmRzOyBpKyspIGRhdGEud3JpdGVJbnQxNkxFKE1hdGgucm91bmQoTWF0aC5zaW4oMiAqIE1hdGguUEkgKiBmcmVxICogaSAvIHJhdGUpICogMzAwMCksIGkgKiAyKTsKICBjb25zdCBoID0gQnVmZmVyLmFsbG9jKDQ0KTsKICBoLndyaXRlKCdSSUZGJywgMCk7IGgud3JpdGVVSW50MzJMRSgzNiArIGRhdGEubGVuZ3RoLCA0KTsgaC53cml0ZSgnV0FWRScsIDgpOyBoLndyaXRlKCdmbXQgJywgMTIpOwogIGgud3JpdGVVSW50MzJMRSgxNiwgMTYpOyBoLndyaXRlVUludDE2TEUoMSwgMjApOyBoLndyaXRlVUludDE2TEUoY2gsIDIyKTsgaC53cml0ZVVJbnQzMkxFKHJhdGUsIDI0KTsKICBoLndyaXRlVUludDMyTEUocmF0ZSAqIGNoICogYml0cyAvIDgsIDI4KTsgaC53cml0ZVVJbnQxNkxFKGNoICogYml0cyAvIDgsIDMyKTsgaC53cml0ZVVJbnQxNkxFKGJpdHMsIDM0KTsKICBoLndyaXRlKCdkYXRhJywgMzYpOyBoLndyaXRlVUludDMyTEUoZGF0YS5sZW5ndGgsIDQwKTsKICByZXR1cm4gQnVmZmVyLmNvbmNhdChbaCwgZGF0YV0pOwp9CmNvbnN0IE5PVF9NRURJQSA9IHsgbmFtZTogJ25vdGVzLnR4dCcsIG1pbWVUeXBlOiAndGV4dC9wbGFpbicsIGJ1ZmZlcjogQnVmZmVyLmZyb20oJ3RoaXMgaXMgbm90IGEgdmlkZW9cbicpIH07CgpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgY29uc3QgdGhyb3duID0gW107CiAgcC5vbigncGFnZWVycm9yJywgKGUpID0+IHRocm93bi5wdXNoKFN0cmluZyhlLm1lc3NhZ2UpLnNwbGl0KCdcbicpWzBdLnNsaWNlKDAsIDE2MCkpKTsKICBhd2FpdCBwLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAzOTAsIGhlaWdodDogODQ0IH0pOwogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDEyMDApOwogIGNvbnN0IGNvYXJzZSA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gbWF0Y2hNZWRpYSgnKHBvaW50ZXI6Y29hcnNlKScpLm1hdGNoZXMpOwogIGNvbnN0IHdhbnQgPSBjb2Fyc2UgPyBDT0FSU0UgOiBGSU5FOwogIGNvbnN0IGxpbmUgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbHBTZXNzaW9uTXNnJykgfHwge30pLnRleHRDb250ZW50KTsKCiAgYXdhaXQgcC5sb2NhdG9yKCcjbHBGaWxlJykuc2V0SW5wdXRGaWxlcyh7IG5hbWU6ICdnb29kLTMwcy53YXYnLCBtaW1lVHlwZTogJ2F1ZGlvL3dhdicsIGJ1ZmZlcjogd2F2KDMwLCA0NDApIH0sIHsgdGltZW91dDogMzAwMDAgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93LmxwVmlkZW8gJiYgbHBWaWRlby5yZWFkeVN0YXRlID49IDIsIG51bGwsIHsgdGltZW91dDogMjAwMDAgfSk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGxwVmlkZW8ubXV0ZWQgPSB0cnVlOyByZXR1cm4gbHBWaWRlby5wbGF5KCkuY2F0Y2goKCkgPT4ge30pOyB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDgwMCk7CgogIC8vIFByZW1pc2U6IHRoZSBwaWNrIHJlYWxseSByZXBsYWNlcyBhIHBsYXlpbmcgZmlsZSBhbmQgdGhlIHVuZG8gaXMgYXJtZWQsIHdoaWNoIGlzIHdoYXQgbWFrZXMgdGhlIG9mZmVyIHRydWUgYXQgYWxsLgogIGNvbnN0IGJlZm9yZSA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93LmxwVmlkZW8gPyB3aW5kb3cubHBWaWRlby5yZWFkeVN0YXRlIDogLTEpOwogIGFzc2VydC5vayhiZWZvcmUgPj0gMiwgJ3ByZW1pc2U6IGEgZmlsZSBpcyBwbGF5aW5nIGJlZm9yZSB0aGUgcGljazsgcmVhZHlTdGF0ZSAnICsgYmVmb3JlKTsKICBhd2FpdCBwLmxvY2F0b3IoJyNscEZpbGUnKS5zZXRJbnB1dEZpbGVzKE5PVF9NRURJQSwgeyB0aW1lb3V0OiAzMDAwMCB9KTsKICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiAhIShkb2N1bWVudC5xdWVyeVNlbGVjdG9yKCcjdnBUb2FzdC5zaG93IC52cC11bmRvJykpLCBudWxsLCB7IHRpbWVvdXQ6IDE1MDAwIH0pOwogIC8vIFRoZSByZWZ1c2FsJ3Mgc2VudGVuY2UgYW5kIHRoZSB0b2FzdCBhcmUgd3JpdHRlbiBieSBkaWZmZXJlbnQgaGFuZHM6IHdhaXQgZm9yIHRoZSBzZW50ZW5jZSB0aGUgcHJvbWlzZSBpcyBhYm91dC4KICAvLyBXYWl0ZWQgZm9yIHRoZSBvZmZlciB0byBqb2luIHRoZSByZWZ1c2FsIGF0IGFsbCwgbm90IGZvciB0aGUgc2VudGVuY2UgdGhpcyBwYXNzIHdhbnRzOiBhIGd1YXJkIHRoYXQgd2FpdHMgZm9yIHRoZQogIC8vIHNlbnRlbmNlIGl0IGlzIGFib3V0IHRvIGFzc2VydCByZXBvcnRzIGEgdGltZW91dCBpbnN0ZWFkIG9mIHRoZSB3cm9uZyBzZW50ZW5jZSBpdCBhY3R1YWxseSBmb3VuZC4KICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiAvd2FzIHJlcGxhY2VkLy50ZXN0KChkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbHBTZXNzaW9uTXNnJykgfHwge30pLnRleHRDb250ZW50IHx8ICcnKSwgbnVsbCwgeyB0aW1lb3V0OiAxNTAwMCB9KTsKICBjb25zdCBzYWlkID0gYXdhaXQgbGluZSgpOwoKICBpZiAoY29hcnNlKSB7CiAgICBhc3NlcnQub2soIS9BbHRcK1ovaS50ZXN0KHNhaWQpLCAnYSB0b3VjaCBkZXZpY2UgaXMgbm90IHRvbGQgdG8gcHJlc3MgYSBrZXkgaXQgZG9lcyBub3QgaGF2ZTsgdGhlIGxpbmUgc2F5cyAnICsgSlNPTi5zdHJpbmdpZnkoc2FpZCkpOwogICAgYXNzZXJ0Lm1hdGNoKHNhaWQsIC90YXAgVW5kby9pLCAndGhlIGxpbmUgYXNrcyBmb3IgdGhlIHRhcCB0aGF0IGlzIG9uIHNjcmVlbjsgaXQgc2F5cyAnICsgSlNPTi5zdHJpbmdpZnkoc2FpZCkpOwogIH0gZWxzZSB7CiAgICBhc3NlcnQubWF0Y2goc2FpZCwgL3ByZXNzIEFsdFwrWi9pLCAnd2l0aCBhIGtleWJvYXJkIHRoZSBsaW5lIHN0aWxsIG5hbWVzIHRoZSBrZXk7IGl0IHNheXMgJyArIEpTT04uc3RyaW5naWZ5KHNhaWQpKTsKICB9CiAgYXNzZXJ0LmRlZXBFcXVhbCh0aHJvd24sIFtdLCAndGhlIHBhZ2UgdGhyb3dzIG5vdGhpbmcgdGhyb3VnaCB0aGlzOiAnICsgSlNPTi5zdHJpbmdpZnkodGhyb3duKSk7CiAgY29uc29sZS5sb2coJ1BBU1Mgcm91bmQxNjk0OSAoJyArIChjb2Fyc2UgPyAnY29hcnNlIHBvaW50ZXInIDogJ2ZpbmUgcG9pbnRlcicpICsgJyk6IHRoZSByZXBsYWNlZC1maWxlIGxpbmUgc2F5cyAnICsgSlNPTi5zdHJpbmdpZnkoc2FpZCkgKyAnIGFuZCB0aGlzIHBhc3Mgd2FudHMgJyArIEpTT04uc3RyaW5naWZ5KHdhbnQpKTsKfSkuY2F0Y2goKGUpID0+IHsgY29uc29sZS5lcnJvcihlLm1lc3NhZ2UgPyBlLm1lc3NhZ2Uuc3BsaXQoJ1xuJylbMF0gOiBlKTsgcHJvY2Vzcy5leGl0Q29kZSA9IDE7IH0pOwo=""").decode('utf-8'))
print('prep: wrote ' + sys.argv[1])
PYGQ
fi
rm -rf scripts/__pycache__ tests/__pycache__ tests/fixtures/__pycache__ server/__pycache__
chmod a-w tests/fixtures 2>/dev/null || true
BASE=$(git rev-parse HEAD)
NEWB=$(python3 -c "import re;print(re.search(r'app-1\.[0-9a-f]{10}\.js',open('index.html',encoding='utf-8').read()).group(0))")
PYTHONDONTWRITEBYTECODE=1 python3 scripts/mkpatch.py "/tmp/module-$N-tap-undo.py" "$BASE" "$NEWB" "$OLDB" index.html scripts/bundles.manifest "$GUARD" "$PREP" tests/round12731-lane13-the-not-media-line-does-not-invent-a-replaced-file.browser.cjs >/dev/null
PKGSHA=$(git show "$BASE:package.json" | sha256sum | cut -d' ' -f1)
printf 'BASEFILE_10 = "package.json %s"\nDECLARATIONS_ONLY_10 = "package.json"\n' "$PKGSHA" >> "/tmp/module-$N-tap-undo.py"
NSHA=$(git show "$BASE:rounds/NUMBERS.md" | sha256sum | cut -d' ' -f1)
printf '\nBASEFILE_9 = "rounds/NUMBERS.md %s"\n' "$NSHA" >> "/tmp/module-$N-tap-undo.py"
echo "base $BASE"
echo "files $NEWB index.html scripts/bundles.manifest $GUARD $PREP tests/round12731-lane13-the-not-media-line-does-not-invent-a-replaced-file.browser.cjs"
echo "delete $OLDB"
echo "patch /tmp/module-$N-tap-undo.py"
