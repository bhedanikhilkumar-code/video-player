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
N = '16591'
G = 'tests/round16591-save-all-undo-removes-the-saved-rows.browser.cjs'
PREP = 'scripts/prep-module-16591.py'
MARK = 'Round 16591'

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

HUNKS = [
  ('the Save all to Watch later Undo marks the rows it takes back dropped before it saves',
   ', function () { laterRestore11000(snap); renderLib(); }, T("Watch later restored"));\n  });',
   ', function () {\n' + NOTE_L + '\n'
   '          var keepL16591 = {}; snap.forEach(function (xL) { keepL16591[xL.id] = 1; });\n'
   '          var goneL16591 = lib.later.filter(function (xL) { return !keepL16591[xL.id]; }).map(function (xL) { return xL.id; });\n'
   '          libDropMark7472(goneL16591);\n'
   '          var okL16591 = laterRestore11000(snap);\n'
   '          renderLib();\n'
   '          if (okL16591 === false) goneL16591.forEach(function (idL) { if (libDropped7472) delete libDropped7472[idL]; });\n'
   '        }, T("Watch later restored"));\n  });'),
]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAxNTAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlLCBzYXZlcyB0aGUgcXVldWUgdG8gV2F0Y2ggbGF0ZXIs
IHByZXNzZXMgVW5kbyBvbiB0aGUgbm90ZSwgYW5kIGJvb3RzIG9uY2UgbW9yZSB0byByZWFkIHRoZSByZWxvYWQuCi8vIFJ1bjog
bm9kZSB0ZXN0cy9yb3VuZDE2NTkxLXNhdmUtYWxsLXVuZG8tcmVtb3Zlcy10aGUtc2F2ZWQtcm93cy5icm93c2VyLmNqcwovLyBS
b3VuZCAxNjU5MSAodzIpOiB0aGUgVW5kbyB1bmRlciAiU2F2ZSBhbGwgdG8gV2F0Y2ggbGF0ZXIiIHB1dCB0aGUgb2xkIGxpc3Qg
YmFjayBpbiBtZW1vcnkgYW5kIHNhaWQgIldhdGNoIGxhdGVyCi8vIHJlc3RvcmVkIiwgYnV0IHRoZSBzYXZlIHVuZGVyIGl0IG1l
cmdlZCB0aGUgdHdvIHZpZGVvcyBpdCBoYWQganVzdCBhZGRlZCBzdHJhaWdodCBiYWNrIGluIC0gdGhpcyB0YWIgaGFkIHdyaXR0
ZW4gdGhlbSBhCi8vIG1vbWVudCBhZ28sIHNvIHRoZSBtZXJnZSByZWFkIHRoZW0gYXMgYW5vdGhlciB0YWIncyByb3dzLiBNZWFz
dXJlZCBhdCAzOTB4ODQ0IG9uIHRoZSBiYXNlOiBhZnRlciBVbmRvIFdhdGNoIGxhdGVyIHN0aWxsCi8vIGhlbGQgW3ZpZDAxLCB2
aWQwMCwgdmlkMDJdIGFuZCBhIHJlbG9hZCBzaG93ZWQgdGhlIHNhbWUgdGhyZWUuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25v
ZGU6YXNzZXJ0L3N0cmljdCcpOwoKcHJvY2Vzcy5jaGRpcihfX2Rpcm5hbWUgKyAnLy4uJyk7CnJlcXVpcmUoJy4vcm91bmQ1Mzgt
aGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBhd2FpdCBwLnNldFZpZXdwb3J0U2l6ZSh7IHdpZHRoOiAz
OTAsIGhlaWdodDogODQ0IH0pOwogIGF3YWl0IHAuYWRkSW5pdFNjcmlwdCgoKSA9PiB7CiAgICB0cnkgewogICAgICBpZiAoIWxv
Y2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1ndWFyZC1zZWVkZWQnKSkgewogICAgICAgIE9iamVjdC5rZXlzKGxvY2FsU3RvcmFnZSku
Zm9yRWFjaCgoaykgPT4geyBpZiAoay5pbmRleE9mKCd2cC0nKSA9PT0gMCkgbG9jYWxTdG9yYWdlLnJlbW92ZUl0ZW0oayk7IH0p
OwogICAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1ndWFyZC1zZWVkZWQnLCAnMScpOwogICAgICAgIGxvY2FsU3RvcmFn
ZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJlZnMudjEnLCBK
U09OLnN0cmluZ2lmeSh7IGxhbmc6ICdlbicsIGxhbmdQaWNrMzYwOiB0cnVlLCBsb3dGeEhpbnRlZDogdHJ1ZSB9KSk7CiAgICAg
ICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXBsYXlsaXN0cy52MScsIEpTT04uc3RyaW5naWZ5KFtdKSk7CiAgICAgICAgbG9j
YWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnLCBKU09OLnN0cmluZ2lmeSh7CiAgICAgICAgICBxdWV1ZTogWwogICAg
ICAgICAgICB7IGlkOiAndmlkMDBhYmNkZWYnLCB0aXRsZTogJ1EwJywgdHM6IDEgfSwKICAgICAgICAgICAgeyBpZDogJ3ZpZDAx
YWJjZGVmJywgdGl0bGU6ICdRMScsIHRzOiAyIH0sCiAgICAgICAgICAgIHsgaWQ6ICd2aWQwMmFiY2RlZicsIHRpdGxlOiAnUTIn
LCB0czogMyB9CiAgICAgICAgICBdLAogICAgICAgICAgaGlzdDogW10sCiAgICAgICAgICBsYXRlcjogW3sgaWQ6ICd2aWQwMWFi
Y2RlZicsIHRpdGxlOiAnUTEnLCB0czogNCB9XSwKICAgICAgICAgIGZhdnM6IFt7IGlkOiAndmlkMDFhYmNkZWYnLCB0aXRsZTog
J1ExJyB9XQogICAgICAgIH0pKTsKICAgICAgfQogICAgfSBjYXRjaCAoZSkge30KICB9KTsKICBjb25zdCByZWFkID0gKCkgPT4g
cC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBsaWIgPSBKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1saWJy
YXJ5LnYxJykgfHwgJ3t9Jyk7CiAgICBjb25zdCB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwVG9hc3QnKTsKICAgIHJl
dHVybiB7CiAgICAgIGxhdGVyOiAobGliLmxhdGVyIHx8IFtdKS5tYXAoKHgpID0+IHguaWQpLnNvcnQoKSwKICAgICAgZmF2czog
KGxpYi5mYXZzIHx8IFtdKS5tYXAoKHgpID0+IHguaWQpLnNvcnQoKSwKICAgICAgdG9hc3Q6IHQgPyB0LnRleHRDb250ZW50LnRy
aW0oKS5zbGljZSgwLCAxNjApIDogJycKICAgIH07CiAgfSk7CiAgY29uc3QgcHJlc3NVbmRvID0gKCkgPT4gcC5ldmFsdWF0ZSgo
KSA9PiB7CiAgICBjb25zdCB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwVG9hc3QnKTsKICAgIGNvbnN0IGIgPSB0ICYm
IFsuLi50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2J1dHRvbiwgW3JvbGU9ImJ1dHRvbiJdJyldCiAgICAgIC5maW5kKChlKSA9PiAvdW5k
by9pLnRlc3QoKGUudGV4dENvbnRlbnQgfHwgJycpICsgKGUuZ2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJykgfHwgJycpKSAmJiAh
ZS5kaXNhYmxlZCk7CiAgICBpZiAoIWIpIHJldHVybiAnbm8gY2hpcCc7CiAgICBiLmNsaWNrKCk7CiAgICByZXR1cm4gJ3VuZG8n
OwogIH0pOwogIGNvbnN0IHRocmVlID0gWyd2aWQwMGFiY2RlZicsICd2aWQwMWFiY2RlZicsICd2aWQwMmFiY2RlZiddOwogIGNv
bnN0IG9uZSA9IFsndmlkMDFhYmNkZWYnXTsKCiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTYwMCk7
CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IHRyeSB7IHdpbmRvdy52cEV4cGFuZFNlY3Rpb24oJ2xpYnJhcnknKTsgfSBjYXRj
aCAoZSkge30gfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogIGNvbnN0IHN0YXJ0ID0gYXdhaXQgcmVhZCgpOwog
IGFzc2VydC5kZWVwRXF1YWwoc3RhcnQubGF0ZXIsIG9uZSwgJ3RoZSBndWFyZCBzdGFydHMgd2l0aCBvbmUgV2F0Y2ggbGF0ZXIg
cm93LCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHN0YXJ0LmxhdGVyKSk7CgogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25z
dCBiID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3F1ZXVlVG9MYXRlckJ0bicpOyBpZiAoYikgYi5jbGljaygpOyB9KTsKICBh
d2FpdCBwLndhaXRGb3JUaW1lb3V0KDkwMCk7CiAgY29uc3Qgc2F2ZWQgPSBhd2FpdCByZWFkKCk7CiAgYXNzZXJ0LmRlZXBFcXVh
bChzYXZlZC5sYXRlciwgdGhyZWUsICdTYXZlIGFsbCBwYXJrcyB0aGUgdHdvIHF1ZXVlIHZpZGVvcyB0aGF0IHdlcmUgbm90IGlu
IFdhdGNoIGxhdGVyLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHNhdmVkLmxhdGVyKSk7CiAgYXNzZXJ0Lm1hdGNoKHNhdmVkLnRv
YXN0LCAvMiB2aWRlb3Mgc2F2ZWQgdG8gV2F0Y2ggbGF0ZXIvLCAndGhlIG5vdGUgY291bnRzIHRoZSB0d28gaXQgc2F2ZWQsIGdv
dCAnICsgSlNPTi5zdHJpbmdpZnkoc2F2ZWQudG9hc3QpKTsKCiAgYXNzZXJ0LmVxdWFsKGF3YWl0IHByZXNzVW5kbygpLCAndW5k
bycsICd0aGUgc2F2ZWQgbm90ZSBvZmZlcnMgVW5kbycpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTIwMCk7CiAgY29uc3Qg
dW5kb25lID0gYXdhaXQgcmVhZCgpOwogIGFzc2VydC5tYXRjaCh1bmRvbmUudG9hc3QsIC9XYXRjaCBsYXRlciByZXN0b3JlZC8s
ICd0aGUgVW5kbyBzYXlzIHRoZSBsaXN0IGlzIGJhY2ssIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkodW5kb25lLnRvYXN0KSk7CiAg
YXNzZXJ0LmRlZXBFcXVhbCh1bmRvbmUubGF0ZXIsIG9uZSwgJ1VuZG8gbGVhdmVzIFdhdGNoIGxhdGVyIHdpdGggdGhlIHJvdyBp
dCBoYWQgYmVmb3JlIHRoZSBzYXZlLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHVuZG9uZS5sYXRlcikpOwoKICBhd2FpdCBwLnJl
bG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdp
bmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDkwMDAwIH0pLmNhdGNoKCgpID0+IHt9KTsKICBhd2FpdCBwLndh
aXRGb3JUaW1lb3V0KDE0MDApOwogIGNvbnN0IGFmdGVyID0gYXdhaXQgcmVhZCgpOwogIGFzc2VydC5kZWVwRXF1YWwoYWZ0ZXIu
bGF0ZXIsIG9uZSwgJ2FuZCBXYXRjaCBsYXRlciBzdGF5cyBhcyB0aGUgVW5kbyBsZWZ0IGl0IGFmdGVyIGEgcmVsb2FkLCBnb3Qg
JyArIEpTT04uc3RyaW5naWZ5KGFmdGVyLmxhdGVyKSk7CiAgY29uc29sZS5sb2coJ1BBU1MgdGhlIFVuZG8gdW5kZXIgU2F2ZSBh
bGwgdG8gV2F0Y2ggbGF0ZXIgdGFrZXMgdGhlIHNhdmVkIHJvd3MgYmFjayBvdXQgb2YgdGhlIHN0b3JlLCBub3Qgb25seSBvZmYg
dGhlIGNhcmQnKTsKfSk7Cg==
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
    print('prep: save-all-undo-removes-the-saved-rows (%s -> %s)' % (base1, cur))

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
