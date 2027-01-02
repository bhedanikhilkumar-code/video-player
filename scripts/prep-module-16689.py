#!/usr/bin/env python3
"""Round 16591 (w2): save-all-undo-removes-the-saved-rows."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16689'
G = 'tests/round16689-top-rated-names-the-missing-ratings.browser.cjs'
PREP = 'scripts/prep-module-16689.py'
MARK = 'Round 16689'

NOTE_L = '''          /* Round ROUNDNNN (w2): this Undo put the old list back in memory and said "Watch later restored", but the save
             under it merged the two videos it had just added straight back in - this tab had written them a moment ago, so
             the merge read them as another tab's rows. Measured at 390x844 on the base: after Undo Watch later still held
             [vid01, vid00, vid02] and a reload showed the same three. The rows the Undo takes back are marked dropped
             before the save, the shape every other library removal uses, and a refused save clears the marks again. */'''

NOTE_F = '''          /* Round ROUNDNNN (w2): same shape as the Save all to Watch later Undo beside it - this one put the old list back
             in memory and said "Favourites restored", but the save under it merged the two videos it had just added back in.
             Measured at 390x844 on the base: after Undo favourites still held [vid00, vid02, vid01] and a reload showed the
             same three. The rows the Undo takes back are marked dropped before the save. */'''

NOTE_R = """    /* Round ROUNDNNN (w2): a video saved again a moment after an Undo went missing - the Undo marks the rows it took
       back dropped for fifteen seconds, and the mark is keyed by the video id, so the next Save all's rows were filtered
       out of the store while its note said they were saved. Measured at 390x844: Save all to Watch later, Undo, then Save
       all to favourites left favourites holding only the row it had. The drop mark on the rows a save adds is cleared
       before the save - the person is asking for them again, and a revive here would outrank the next Undo's mark. */"""

HUNKS = [["the top-rated chip names the missing ratings", "    if (!add.length) { var favRows14728c = favList && favList.querySelectorAll ? favList.querySelectorAll(\"li[data-vid]\").length : 0; showLibErr(T(eligible && leftOut ? \"The queue is full at \" + QUEUE_CAP + \" videos.\" : favRows14728c ? \"The filters hide every video - nothing to save.\" : \"No favourites rated 4 or 5 stars to add.\")); return; }", "    if (!add.length) {\n      /* Round ROUNDNNN (w2): this line named the filters whenever the favourites card had rows drawn, so three\n         favourites with no ratings got \"The filters hide every video - nothing to save.\" over a card no search was\n         narrowing - measured at 390x844, and the honest sentence it already had (\"No favourites rated 4 or 5 stars to\n         add.\") was reachable only when the card drew no rows at all. The filters line now needs a search that really\n         hides a favourite. */\n      var hidden5638 = false;\n      if (shown5638) { for (var hi5638 = 0; hi5638 < lib.favs.length; hi5638++) { if (!shown5638[lib.favs[hi5638].id]) { hidden5638 = true; break; } } }\n      showLibErr(T(eligible && leftOut ? \"The queue is full at \" + QUEUE_CAP + \" videos.\" : hidden5638 ? \"The filters hide every video - nothing to save.\" : \"No favourites rated 4 or 5 stars to add.\"));\n      return;\n    }"]]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAxMjAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlIG9uY2UsIHByZXNzZXMgdGhlIHRvcC1yYXRlZCBjaGlw
IG9uIHRocmVlIHVucmF0ZWQgZmF2b3VyaXRlcywgdGhlbiB3aXRoIGEKLy8gc2VhcmNoIHRoYXQgaGlkZXMgdGhlbSBhbGwsIGFu
ZCByZWFkcyB0aGUgbGluZSB1bmRlciB0aGUgY2FyZCBib3RoIHRpbWVzLgovLyBSdW46IG5vZGUgdGVzdHMvcm91bmQxNjY4OS10
b3AtcmF0ZWQtbmFtZXMtdGhlLW1pc3NpbmctcmF0aW5ncy5icm93c2VyLmNqcwovLyBSb3VuZCAxNjY4OSAodzIpOiB0aGUgZmF2
b3VyaXRlcyBjaGlwICJRdWV1ZSB0b3AgcmF0ZWQiIHNhaWQgIlRoZSBmaWx0ZXJzIGhpZGUgZXZlcnkgdmlkZW8gLSBub3RoaW5n
IHRvIHNhdmUuIiBvdmVyCi8vIHRocmVlIGZhdm91cml0ZXMgZHJhd24gd2l0aCBubyBzZWFyY2ggb24gLSBub3RoaW5nIHdhcyBm
aWx0ZXJlZCwgYW5kIG5vbmUgb2YgdGhlbSB3YXMgcmF0ZWQgNCBvciA1LCB3aGljaCBpcyB0aGUgcmVhbAovLyByZWFzb24gaXQg
aGFkIG5vdGhpbmcgdG8gYWRkLiBNZWFzdXJlZCBhdCAzOTB4ODQ0Lgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2Vy
dC9zdHJpY3QnKTsKCnByb2Nlc3MuY2hkaXIoX19kaXJuYW1lICsgJy8uLicpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3Mu
Y2pzJykoYXN5bmMgKHsgcCwgYm9vdCwgZXJyb3JzIH0pID0+IHsKICBhd2FpdCBwLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAz
OTAsIGhlaWdodDogODQ0IH0pOwogIGF3YWl0IHAuYWRkSW5pdFNjcmlwdCgoKSA9PiB7CiAgICB0cnkgewogICAgICBpZiAoIWxv
Y2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1ndWFyZC1zZWVkZWQnKSkgewogICAgICAgIE9iamVjdC5rZXlzKGxvY2FsU3RvcmFnZSku
Zm9yRWFjaCgoaykgPT4geyBpZiAoay5pbmRleE9mKCd2cC0nKSA9PT0gMCkgbG9jYWxTdG9yYWdlLnJlbW92ZUl0ZW0oayk7IH0p
OwogICAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1ndWFyZC1zZWVkZWQnLCAnMScpOwogICAgICAgIGxvY2FsU3RvcmFn
ZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJlZnMudjEnLCBK
U09OLnN0cmluZ2lmeSh7IGxhbmc6ICdlbicsIGxhbmdQaWNrMzYwOiB0cnVlLCBsb3dGeEhpbnRlZDogdHJ1ZSB9KSk7CiAgICAg
ICAgY29uc3QgZiA9IFsnYScsICdiJywgJ2MnXS5tYXAoKHgsIGkpID0+ICh7IGlkOiAndmlkMCcgKyB4ICsgJzAwMDAwJyArIHgs
IHRpdGxlOiAnQ2xpcCAnICsgeC50b1VwcGVyQ2FzZSgpLCB0czogaSB9KSk7CiAgICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0o
J3ZwLWxpYnJhcnkudjEnLCBKU09OLnN0cmluZ2lmeSh7IHF1ZXVlOiBbXSwgZmF2czogZiwgbGF0ZXI6IFtdLCBoaXN0OiBbXSB9
KSk7CiAgICAgIH0KICAgIH0gY2F0Y2ggKGUpIHt9CiAgfSk7CiAgY29uc3QgbGluZSA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4g
eyBjb25zdCBlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xpYkVycm9yJyk7IHJldHVybiBlID8gKGUudGV4dENvbnRlbnQg
fHwgJycpLnRyaW0oKS5zbGljZSgwLCAxNjApIDogJyc7IH0pOwogIGNvbnN0IHByZXNzID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9
PiB7IGNvbnN0IGIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmF2UXVldWVUb3BCdG4nKTsgaWYgKGIpIGIuY2xpY2soKTsg
fSk7CiAgY29uc3QgcXVldWVkID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiAoSlNPTi5wYXJzZShsb2NhbFN0b3JhZ2UuZ2V0SXRl
bSgndnAtbGlicmFyeS52MScpIHx8ICd7fScpLnF1ZXVlIHx8IFtdKS5sZW5ndGgpOwoKICBhd2FpdCBib290KCk7CiAgYXdhaXQg
cC53YWl0Rm9yVGltZW91dCgxNjAwKTsKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgdHJ5IHsgd2luZG93LnZwRXhwYW5kU2Vj
dGlvbignbGlicmFyeScpOyB9IGNhdGNoIChlKSB7fSB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDgwMCk7CiAgY29uc3Qg
ZHJhd24gPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJyNmYXZMaXN0IGxpW2RhdGEt
dmlkXScpLmxlbmd0aCk7CiAgYXNzZXJ0Lm9rKGRyYXduID49IDMsICd0aGUgZ3VhcmQgc3RhcnRzIHdpdGggdGhyZWUgZmF2b3Vy
aXRlcyBkcmF3biwgZ290ICcgKyBkcmF3bik7CgogIGF3YWl0IHByZXNzKCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDAp
OwogIGNvbnN0IG5vUmF0aW5nID0gYXdhaXQgbGluZSgpOwogIGFzc2VydC5tYXRjaChub1JhdGluZywgL3JhdGVkIDQgb3IgNS9p
LCAndGhyZWUgdW5yYXRlZCBmYXZvdXJpdGVzIG5hbWUgdGhlIG1pc3NpbmcgcmF0aW5nczogJyArIEpTT04uc3RyaW5naWZ5KG5v
UmF0aW5nKSk7CiAgYXNzZXJ0LmRvZXNOb3RNYXRjaChub1JhdGluZywgL2ZpbHRlci9pLCAnYW5kIGRvIG5vdCBibGFtZSBhIGZp
bHRlciB0aGF0IGlzIG5vdCBvbjogJyArIEpTT04uc3RyaW5naWZ5KG5vUmF0aW5nKSk7CiAgYXNzZXJ0LmVxdWFsKGF3YWl0IHF1
ZXVlZCgpLCAwLCAnbm90aGluZyB3YXMgcXVldWVkJyk7CgogIGNvbnN0IHR5cGVkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7
CiAgICBjb25zdCBib3ggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGliU2VhcmNoJyk7CiAgICBpZiAoIWJveCkgcmV0dXJu
ICdubyBib3gnOwogICAgYm94LnZhbHVlID0gJ3p6enotbm8tc3VjaC12aWRlbyc7CiAgICBib3guZGlzcGF0Y2hFdmVudChuZXcg
RXZlbnQoJ2lucHV0JywgeyBidWJibGVzOiB0cnVlIH0pKTsKICAgIHJldHVybiAndHlwZWQnOwogIH0pOwogIGFzc2VydC5lcXVh
bCh0eXBlZCwgJ3R5cGVkJywgJ3RoZSBsaWJyYXJ5IHNlYXJjaCBpcyB0aGVyZSB0byBuYXJyb3cgdGhlIGNhcmQnKTsKICBhd2Fp
dCBwLndhaXRGb3JUaW1lb3V0KDEwMDApOwogIGF3YWl0IHByZXNzKCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwog
IGNvbnN0IGZpbHRlcmVkID0gYXdhaXQgbGluZSgpOwogIGFzc2VydC5tYXRjaChmaWx0ZXJlZCwgL2ZpbHRlcnMgaGlkZSBldmVy
eSB2aWRlby9pLCAnYSBzZWFyY2ggdGhhdCByZWFsbHkgaGlkZXMgdGhlbSBhbGwgc2F5cyBzbzogJyArIEpTT04uc3RyaW5naWZ5
KGZpbHRlcmVkKSk7CiAgYXNzZXJ0LmVxdWFsKGF3YWl0IHF1ZXVlZCgpLCAwLCAnYW5kIHN0aWxsIHF1ZXVlcyBub3RoaW5nJyk7
CiAgYXNzZXJ0LmRlZXBFcXVhbChlcnJvcnMsIFtdLCAnbm8gcGFnZSBlcnJvcnMnKTsKICBjb25zb2xlLmxvZygnUEFTUyB0aGUg
dG9wLXJhdGVkIGNoaXAgbmFtZXMgdGhlIG1pc3NpbmcgcmF0aW5ncywgYW5kIG9ubHkgYmxhbWVzIHRoZSBmaWx0ZXJzIHdoZW4g
YSBzZWFyY2ggaGlkZXMgdGhlIGNhcmQnKTsKfSk7Cg==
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

for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-1\.[0-9a-f]{10}\.js', f) and f != base1 and f not in onbase:
        os.remove(os.path.join(ROOT, f))
        print('prep: swept a leftover bundle ' + f)
write('index.html', run(['git', 'show', base + ':index.html']))
write('scripts/bundles.manifest', run(['git', 'show', base + ':scripts/bundles.manifest']))

if MARK in run(['git', 'show', base + ':' + base1]):
    cur = base1
    print('prep: the tree already carries the change')
else:
    s = run(['git', 'show', base + ':' + base1])
    for what, anchor, repl in HUNKS:
        if s.count(anchor) != 1:
            sys.exit('prep: the %s anchor appears %d times' % (what, s.count(anchor)))
        s = s.replace(anchor, repl.replace('ROUNDNNN', N), 1)
    raw = s.encode('utf-8')
    new_name = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    with open(os.path.join(ROOT, new_name), 'wb') as fh:
        fh.write(raw)
    if new_name != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    write('index.html', read('index.html').replace(base1, new_name))
    man = read('scripts/bundles.manifest')
    write('scripts/bundles.manifest', man.replace('%s %s' % (base1, base1.split('.')[1]), '%s %s' % (new_name, new_name.split('.')[1])))
    subprocess.run(['node', '--check', os.path.join(ROOT, new_name)], cwd=ROOT, check=True)
    cur = A1.search(read('index.html')).group(0)
    print('prep: top-rated-names-the-missing-ratings (%s -> %s)' % (base1, cur))

write(G, base64.b64decode(''.join(GUARD_B64.split())).decode())

try:
    _self = os.path.abspath(__file__)
    _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as _e:
    print('prep: could not write itself into the tree: ' + str(_e))

FILES = ['index.html', cur, 'scripts/bundles.manifest', G, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)
