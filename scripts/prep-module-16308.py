#!/usr/bin/env python3
"""Round 16308 (w2, kit from w17): the notes import names the blocks it could not read."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16308'
G = 'tests/round16308-notes-unread.browser.cjs'
PREP = 'scripts/prep-module-16308.py'
MARK = 'round-notes-unread-w17'
DICT_OLD = '" (skipped, already have a note: ": [" (छोड़े, पहले से नोट है: ", " (છોડ્યા, પહેલેથી નોંધ છે: "],'
DICT_NEW = '" (skipped, already have a note: ": [" (छोड़े, पहले से नोट है: ", " (છોડ્યા, પહેલેથી નોંધ છે: "],\n    " (skipped, could not be read: ": [" (छोड़े, पढ़े नहीं जा सके: ", " (છોડ્યા, વાંચી શકાયા નહીં: "], /* round-notes-unread-w17 */'
PARSE_OLD = '        var items = window.__vpParseNotesFile(String(rd.result || ""));\n        if (!items.length) { toast(T("That file has no notes to import.")); return; }'
PARSE_NEW = '        var items = window.__vpParseNotesFile(String(rd.result || ""));\n        /* round-notes-unread-w17: a block the parser could not read is named, not dropped in silence */\n        var blocksW17 = String(rd.result || "").replace(/\\r\\n?/g, "\\n").split(/\\n\\s*-{4,}\\s*\\n/).filter(function (b17) { return b17.trim(); }).length;\n        var unreadW17 = Math.max(0, blocksW17 - items.length);\n        var unreadSayW17 = unreadW17 ? T(" (skipped, could not be read: ") + unreadW17 + ")" : "";\n        if (!items.length) { toast(T("That file has no notes to import.") + unreadSayW17); return; }'
TAIL = 'fullN3330 ? T(" (not added, notes list is full: ") + fullN3330 + ")" : "")'
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAxNTAgcyAtIG1lYXN1cmVkIDYyIHMgYWxvbmUgb24gdGhpcyBib3ggMjAyNi0xMi0zMCAob25lIGJv
b3QsIHRocmVlIHNtYWxsIGZpbGVzIHBhY2tlZCBpbnRvIHRoZSBpbXBvcnQgaW5wdXQpLgovLyBSb3VuZCAxNjMwOCAodzIsIGtp
dCBmcm9tIHcxNyk6IHRoZSBub3RlcyBpbXBvcnQgbmFtZXMgdGhlIGJsb2NrcyBpdCBjb3VsZCBub3QgcmVhZC4gQSBub3RlcyBm
aWxlIGlzIGEgbGlzdCBvZiBibG9ja3MgLSBhCi8vIHlvdXR1LmJlIGxpbmsgbGluZSwgdGhlbiB0aGUgbm90ZSAtIGFuZCB0aGUg
cGFyc2VyIGtlZXBzIGEgYmxvY2sgb25seSB3aGVuIGl0IHN0YXJ0cyB3aXRoIGEgeW91dHUuYmUgbGluayBhbmQgY2FycmllcyB0
ZXh0LgovLyBNZWFzdXJlZDogZm91ciBibG9ja3MgaW4gdGhlIGZpbGUsIHR3byBvZiB0aGVtIHVucmVhZGFibGUgKG9uZSBvbiBh
IGZ1bGwgeW91dHViZS5jb20gbGluaywgb25lIHdpdGggYSBsaW5rIGFuZCBubyBub3RlKSwgYW5kCi8vIHRoZSBpbXBvcnQgc2Fp
ZCAiTm90ZXMgaW1wb3J0ZWQ6IDIiIHdpdGggbm90aGluZyBhYm91dCB0aGUgb3RoZXIgdHdvLiBUaGUgaW1wb3J0IGNvdW50cyB0
aGUgYmxvY2tzIGl0IGNvdWxkIG5vdCByZWFkIGFuZAovLyBuYW1lcyB0aGVtIGluIHRoZSBzYW1lIHNlbnRlbmNlIG5vdywgdGhl
IHdheSBpdHMgb3RoZXIgc2tpcHMgYXJlIG5hbWVkLgovLwovLyBUaGUgZmlsZSBnb2VzIGludG8gdGhlIGlucHV0IHRoZSB3YXkg
dGhlIGFwcCdzIG93biBndWFyZHMgZG8gaXQ6IGEgRGF0YVRyYW5zZmVyIHdpdGggYSBjaGFuZ2UgZXZlbnQsIGJlY2F1c2UgdGhl
IGNvbnRyb2wgaXMKLy8gYmVoaW5kIGEgY29sbGFwc2VkIHBhbmVsIGFuZCBzZXRJbnB1dEZpbGVzIHdhaXRzIGZvciBhIHZpc2li
aWxpdHkgdGhpcyBwYWdlIGRvZXMgbm90IGdpdmUgaXQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmlj
dCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgY29uc3QgRklM
RVMgPSB7CiAgICBtaXhlZDogWwogICAgICAnaHR0cHM6Ly95b3V0dS5iZS9hYWFhYWFhYWFhYScsICdGaXJzdCBub3RlIHRleHQg
aGVyZS4nLCAnLS0tLScsCiAgICAgICdodHRwczovL3lvdXR1LmJlL2JiYmJiYmJiYmJiJywgJ1NlY29uZCBub3RlIHRleHQgaGVy
ZS4nLCAnLS0tLScsCiAgICAgICdodHRwczovL3d3dy55b3V0dWJlLmNvbS93YXRjaD92PWNjY2NjY2NjY2NjJywgJ0Egbm90ZSBv
biBhIGZ1bGwgeW91dHViZS5jb20gbGluay4nLCAnLS0tLScsCiAgICAgICdodHRwczovL3lvdXR1LmJlL2RkZGRkZGRkZGRkJywg
JycKICAgIF0uam9pbignXG4nKSwKICAgIHVucmVhZGFibGU6IFsKICAgICAgJ2h0dHBzOi8vdmltZW8uY29tLzEyMzQ1Njc4OScs
ICdBIG5vdGUgb24gYW5vdGhlciBzaXRlLicsICctLS0tJywKICAgICAgJ2h0dHBzOi8veW91dHUuYmUvZ2dnZ2dnZ2dnZ2cnLCAn
JwogICAgXS5qb2luKCdcbicpLAogICAgY2xlYW46IFsKICAgICAgJ2h0dHBzOi8veW91dHUuYmUvZWVlZWVlZWVlZWUnLCAnVGhp
cmQgbm90ZSB0ZXh0IGhlcmUuJywgJy0tLS0nLAogICAgICAnaHR0cHM6Ly95b3V0dS5iZS9mZmZmZmZmZmZmZicsICdGb3VydGgg
bm90ZSB0ZXh0IGhlcmUuJwogICAgXS5qb2luKCdcbicpCiAgfTsKICBjb25zdCB0b2FzdCA9ICgpID0+IHAuZXZhbHVhdGUoKCkg
PT4gewogICAgY29uc3QgdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0Jyk7CiAgICByZXR1cm4gdCA/ICh0LnRl
eHRDb250ZW50IHx8ICcnKS5yZXBsYWNlKC9ccysvZywgJyAnKS50cmltKCkuc2xpY2UoMCwgMjAwKSA6ICcnOwogIH0pOwogIGNv
bnN0IHBhY2sgPSAodGV4dCwgbmFtZSkgPT4gcC5ldmFsdWF0ZSgoeyB0ZXh0LCBuYW1lIH0pID0+IHsKICAgIGNvbnN0IGlucCA9
IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdub3Rlc0ZpbGVJbicpOwogICAgaWYgKCFpbnApIHJldHVybiAnbm8gaW1wb3J0IGlu
cHV0JzsKICAgIGNvbnN0IGR0ID0gbmV3IERhdGFUcmFuc2ZlcigpOwogICAgZHQuaXRlbXMuYWRkKG5ldyBGaWxlKFt0ZXh0XSwg
bmFtZSwgeyB0eXBlOiAndGV4dC9wbGFpbicgfSkpOwogICAgaW5wLmZpbGVzID0gZHQuZmlsZXM7CiAgICBpbnAuZGlzcGF0Y2hF
dmVudChuZXcgRXZlbnQoJ2NoYW5nZScsIHsgYnViYmxlczogdHJ1ZSB9KSk7CiAgICByZXR1cm4gJ3NlbnQnOwogIH0sIHsgdGV4
dCwgbmFtZSB9KTsKICBjb25zdCBzZXR0bGUgPSAocHJldikgPT4gcC53YWl0Rm9yRnVuY3Rpb24oKHdhcykgPT4gewogICAgY29u
c3QgdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0Jyk7CiAgICByZXR1cm4gdCAmJiAodC50ZXh0Q29udGVudCB8
fCAnJykucmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpICE9PSB3YXM7CiAgfSwgcHJldiwgeyB0aW1lb3V0OiAxMjAwMCB9KS5j
YXRjaCgoKSA9PiB7fSk7CgogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDMyMCwgaGVpZ2h0OiA5MDAgfSk7CiAg
YXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBsb2NhbFN0b3JhZ2UuY2xlYXIoKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVt
KCd2cC10b3VyLnYxJywgJzEnKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5
KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICAgIGxvY2FsU3RvcmFnZS5z
ZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkoeyBxdWV1ZTogW10sIGZhdnM6IFtdLCBsYXRlcjogW10sIHFj
dXI6IG51bGwsIGhpc3Q6IFtdIH0pKTsKICB9KTsKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkg
PT4gd2luZG93Ll9fdnBNYWluT2szMjUgPT09IHRydWUsIG51bGwsIHsgdGltZW91dDogNjAwMDAgfSk7CiAgYXdhaXQgcC53YWl0
Rm9yVGltZW91dCgxNDAwKTsKCiAgLy8gMS4gZm91ciBibG9ja3MgaW4gdGhlIGZpbGUsIHR3byBvZiB0aGVtIHVucmVhZGFibGUK
ICBhc3NlcnQuZXF1YWwoYXdhaXQgcGFjayhGSUxFUy5taXhlZCwgJ21peGVkLnR4dCcpLCAnc2VudCcsICdwcmVtaXNlOiB0aGUg
bm90ZXMgaW1wb3J0IGlucHV0IGlzIG9uIHRoZSBwYWdlJyk7CiAgYXdhaXQgc2V0dGxlKCcnKTsKICBhd2FpdCBwLndhaXRGb3JU
aW1lb3V0KDgwMCk7CiAgY29uc3QgbWl4ZWQgPSBhd2FpdCB0b2FzdCgpOwogIGNvbnN0IG5vdGVzID0gYXdhaXQgcC5ldmFsdWF0
ZSgoKSA9PiBPYmplY3Qua2V5cyhKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1ub3Rlcy52MScpIHx8ICd7fScp
KS5sZW5ndGgpOwogIGFzc2VydC5vaygvTm90ZXMgaW1wb3J0ZWQ6IDIvLnRlc3QobWl4ZWQpLCAndGhlIHR3byByZWFkYWJsZSBu
b3RlcyB3ZXJlIG5vdCByZXBvcnRlZDogJyArIEpTT04uc3RyaW5naWZ5KG1peGVkKSk7CiAgYXNzZXJ0LmVxdWFsKG5vdGVzLCAy
LCAndGhlIHR3byByZWFkYWJsZSBub3RlcyB3ZXJlIG5vdCBzdG9yZWQ6ICcgKyBub3Rlcyk7CiAgYXNzZXJ0Lm9rKC9jb3VsZCBu
b3QgYmUgcmVhZDogMi8udGVzdChtaXhlZCksICd0aGUgdHdvIHVucmVhZGFibGUgYmxvY2tzIHdlcmUgbm90IG5hbWVkOiAnICsg
SlNPTi5zdHJpbmdpZnkobWl4ZWQpKTsKCiAgLy8gMi4gYSBmaWxlIHdob3NlIGJsb2NrcyBhcmUgYWxsIHVucmVhZGFibGUgc2F5
cyBzbyB3aXRoIGEgY291bnQKICBhd2FpdCBwYWNrKEZJTEVTLnVucmVhZGFibGUsICd1bnJlYWRhYmxlLnR4dCcpOwogIGF3YWl0
IHNldHRsZShtaXhlZCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg4MDApOwogIGNvbnN0IHVucmVhZGFibGUgPSBhd2FpdCB0
b2FzdCgpOwogIGFzc2VydC5vaygvbm8gbm90ZXMgdG8gaW1wb3J0L2kudGVzdCh1bnJlYWRhYmxlKSwgJ3RoZSBhbGwtdW5yZWFk
YWJsZSBmaWxlIGRpZCBub3Qgc2F5IGl0IGhhZCBubyBub3RlczogJyArIEpTT04uc3RyaW5naWZ5KHVucmVhZGFibGUpKTsKICBh
c3NlcnQub2soL2NvdWxkIG5vdCBiZSByZWFkOiAyLy50ZXN0KHVucmVhZGFibGUpLCAndGhlIHR3byB1bnJlYWRhYmxlIGJsb2Nr
cyB3ZXJlIG5vdCBuYW1lZDogJyArIEpTT04uc3RyaW5naWZ5KHVucmVhZGFibGUpKTsKCiAgLy8gMy4gYSBjbGVhbiBmaWxlIGRv
ZXMgbm90IHJhaXNlIGEgZmFsc2UgYWxhcm0KICBhd2FpdCBwYWNrKEZJTEVTLmNsZWFuLCAnY2xlYW4udHh0Jyk7CiAgYXdhaXQg
c2V0dGxlKHVucmVhZGFibGUpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoODAwKTsKICBjb25zdCBjbGVhbiA9IGF3YWl0IHRv
YXN0KCk7CiAgYXNzZXJ0Lm9rKC9Ob3RlcyBpbXBvcnRlZDogMi8udGVzdChjbGVhbiksICd0aGUgY2xlYW4gZmlsZSB3YXMgbm90
IHJlcG9ydGVkOiAnICsgSlNPTi5zdHJpbmdpZnkoY2xlYW4pKTsKICBhc3NlcnQub2soIS9jb3VsZCBub3QgYmUgcmVhZC8udGVz
dChjbGVhbiksICdhIGNsZWFuIGZpbGUgcmVwb3J0ZWQgdW5yZWFkYWJsZSBibG9ja3M6ICcgKyBKU09OLnN0cmluZ2lmeShjbGVh
bikpOwoKICBjb25zb2xlLmxvZygnUEFTUyB0aGUgbm90ZXMgaW1wb3J0IG5hbWVzIHRoZSBibG9ja3MgaXQgY291bGQgbm90IHJl
YWQsIGFuZCBhIGNsZWFuIGZpbGUgcmFpc2VzIG5vIGZhbHNlIGFsYXJtJyk7Cn0pOwo=
"""


def read(p):
    with io.open(os.path.join(ROOT, p), encoding='utf-8', newline='') as fh:
        return fh.read()


def write(p, t):
    with io.open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='') as fh:
        fh.write(t)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


base = os.environ.get('VP_BASE') or (ARG if re.fullmatch(r'[0-9a-f]{40}', ARG) else '') or run(['git', 'rev-parse', 'HEAD']).strip()
named = re.findall(r'app-1\.[0-9a-f]{10}\.js', run(['git', 'show', base + ':index.html']))
if len(named) != 1:
    sys.exit('prep: the base page names %d app-1 bundles' % len(named))
base1 = named[0]
onbase = run(['git', 'ls-tree', base, '--name-only']).split()
strays = [f for f in onbase if re.fullmatch(r'app-1\.[0-9a-f]{10}\.js', f) and f != base1]
if strays:
    sys.exit('prep: the base carries app-1 bundle(s) the page does not name: ' + ', '.join(strays))

cur = A1.search(read('index.html')).group(0)
if MARK in read(cur):
    print('prep: the tree already carries the change')
else:
    data = run(['git', 'show', base + ':' + base1])
    for old, new, label, want in ((DICT_OLD, DICT_NEW, 'dictionary entry', 1),
                                  (PARSE_OLD, PARSE_NEW, 'parser call', 1),
                                  (TAIL, TAIL + ' + unreadSayW17', 'message tail', 2)):
        n = data.count(old)
        if n != want:
            sys.exit('prep: %d matches for the %s, expected %d' % (n, label, want))
        data = data.replace(old, new)
    raw = data.encode('utf-8')
    new_name = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    with open(os.path.join(ROOT, new_name), 'wb') as fh:
        fh.write(raw)
    if new_name != base1:
        os.remove(os.path.join(ROOT, base1))
    write('index.html', read('index.html').replace(base1, new_name))
    man = read('scripts/bundles.manifest')
    write('scripts/bundles.manifest', man.replace('%s %s' % (base1, base1.split('.')[1]), '%s %s' % (new_name, new_name.split('.')[1])))
    subprocess.run(['node', '--check', os.path.join(ROOT, new_name)], cwd=ROOT, check=True)
    cur = A1.search(read('index.html')).group(0)
    print('prep: the import names the blocks it could not read (%s -> %s)' % (base1, cur))

write(G, base64.b64decode(''.join(GUARD_B64.split())).decode())

FILES = ['index.html', 'package.json', cur, 'scripts/bundles.manifest', G, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)
