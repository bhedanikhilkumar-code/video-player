#!/usr/bin/env python3
"""Round 16562 (w2, kit): watch-later-undo-removes-the-parked-rows."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16562'
G = 'tests/round16562-watch-later-undo-removes-the-parked-rows.browser.cjs'
PREP = 'scripts/prep-module-16562.py'
MARK = 'Round 16562'
HUNKS = [('the Watch later undo marks the parked rows dropped before it saves', 'function () { lib.later = snapWL; saveLib(); renderLib(); }, T("Watch later list restored"));', 'function () {\n          /* Round ROUNDNNN (w2): this Undo put the old list back in memory and said "Watch later list restored", but the\n             save under it merged the parked rows back in - this tab had written them a moment ago, so the merge read them as\n             another tab\'s rows. Measured at 390x844: after Undo Watch later still held the two parked videos and a reload\n             showed them again. The parked ids are marked dropped before the save, the shape every other library removal\n             uses, and a refused save puts the list back and says why. */\n          var keepW37469 = {}; snapWL.forEach(function (xW) { keepW37469[xW.id] = 1; });\n          var goneW37469 = lib.later.filter(function (xW) { return !keepW37469[xW.id]; }).map(function (xW) { return xW.id; });\n          lib.later = snapWL;\n          libDropMark7472(goneW37469);\n          var okW37469 = saveLib(); renderLib();\n          if (okW37469 === false) {\n            goneW37469.forEach(function (idW) { if (libDropped7472) delete libDropped7472[idW]; });\n            window.toastFail9064(T("Could not save - the browser would not store it. Free some space or allow storage for this site, then try again."));\n          }\n        }, T("Watch later list restored"));')]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAyMDAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlLCBwYXJrcyBhIHBsYXlsaXN0IGluIFdhdGNoIGxhdGVy
LCBwcmVzc2VzIFVuZG8sIGFuZCBib290cyBvbmNlIG1vcmUgdG8gcmVhZCB0aGUgcmVsb2FkLgovLyBSdW46IG5vZGUgdGVzdHMv
cm91bmQxNjU2Mi13YXRjaC1sYXRlci11bmRvLXJlbW92ZXMtdGhlLXBhcmtlZC1yb3dzLmJyb3dzZXIuY2pzCi8vIFJvdW5kIDE2
NTYyICh3Mik6IHRoZSBVbmRvIHVuZGVyICJUbyBXYXRjaCBsYXRlciIgcHV0IHRoZSBvbGQgbGlzdCBiYWNrIGluIG1lbW9yeSBh
bmQgc2FpZCAiV2F0Y2ggbGF0ZXIgbGlzdCByZXN0b3JlZCIsIGJ1dCB0aGUKLy8gc2F2ZSB1bmRlciBpdCBtZXJnZWQgdGhlIHBh
cmtlZCByb3dzIGJhY2sgaW4gLSB0aGV5IHdlcmUgd3JpdHRlbiBieSB0aGlzIHRhYiBhIG1vbWVudCBhZ28sIHNvIHRoZSBtZXJn
ZSByZWFkIHRoZW0gYXMgYW5vdGhlcgovLyB0YWIncyByb3dzLiBNZWFzdXJlZCBhdCAzOTB4ODQ0IG9uIHRoZSBiYXNlOiBhZnRl
ciBVbmRvIFdhdGNoIGxhdGVyIHN0aWxsIGhlbGQgW3ZpZDA5LCB2aWQwMCwgdmlkMDFdIGFuZCBhIHJlbG9hZCBzaG93ZWQgdGhl
Ci8vIHNhbWUgdGhyZWUuIFRoZSBVbmRvIG1hcmtzIHRoZSBwYXJrZWQgaWRzIGFzIGRyb3BwZWQgYmVmb3JlIGl0IHNhdmVzLCBz
byB0aGUgbWVyZ2UgbGV0cyB0aGVtIGdvLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKCnBy
b2Nlc3MuY2hkaXIoX19kaXJuYW1lICsgJy8uLicpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsg
cCwgYm9vdCB9KSA9PiB7CiAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogMzkwLCBoZWlnaHQ6IDg0NCB9KTsKICBh
d2FpdCBwLmFkZEluaXRTY3JpcHQoKCkgPT4gewogICAgdHJ5IHsKICAgICAgaWYgKCFsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAt
Z3VhcmQtc2VlZGVkJykpIHsKICAgICAgICBPYmplY3Qua2V5cyhsb2NhbFN0b3JhZ2UpLmZvckVhY2goKGspID0+IHsgaWYgKGsu
aW5kZXhPZigndnAtJykgPT09IDApIGxvY2FsU3RvcmFnZS5yZW1vdmVJdGVtKGspOyB9KTsKICAgICAgICBsb2NhbFN0b3JhZ2Uu
c2V0SXRlbSgndnAtZ3VhcmQtc2VlZGVkJywgJzEnKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtdG91ci52MScs
ICcxJyk7CiAgICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXByZWZzLnYxJywgSlNPTi5zdHJpbmdpZnkoeyBsYW5nOiAn
ZW4nLCBsYW5nUGljazM2MDogdHJ1ZSwgbG93RnhIaW50ZWQ6IHRydWUgfSkpOwogICAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVt
KCd2cC1wbGF5bGlzdHMudjEnLCBKU09OLnN0cmluZ2lmeShbeyBuYW1lOiAnV0xNaXgnLCBpdGVtczogWwogICAgICAgICAgeyBp
ZDogJ3ZpZDAwYWJjZGVmJywgdGl0bGU6ICdWMCcgfSwgeyBpZDogJ3ZpZDAxYWJjZGVmJywgdGl0bGU6ICdWMScgfQogICAgICAg
IF0gfV0pKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbGlicmFyeS52MScsIEpTT04uc3RyaW5naWZ5KHsgcXVl
dWU6IFtdLCBoaXN0OiBbXSwgbGF0ZXI6IFt7IGlkOiAndmlkMDlhYmNkZWYnLCB0aXRsZTogJ09sZCcsIHRzOiAxIH1dLCBmYXZz
OiBbXSB9KSk7CiAgICAgIH0KICAgIH0gY2F0Y2ggKGUpIHt9CiAgfSk7CiAgY29uc3QgbGF0ZXIgPSAoKSA9PiBwLmV2YWx1YXRl
KCgpID0+IHsKICAgIGNvbnN0IGxpYiA9IEpTT04ucGFyc2UobG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnKSB8
fCAne30nKTsKICAgIGNvbnN0IHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpOwogICAgcmV0dXJuIHsgaWRz
OiAobGliLmxhdGVyIHx8IFtdKS5tYXAoKHgpID0+IHguaWQpLCB0b2FzdDogdCA/IHQudGV4dENvbnRlbnQudHJpbSgpLnNsaWNl
KDAsIDEyMCkgOiAnJyB9OwogIH0pOwogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE2MDApOwogIGF3
YWl0IHAuZXZhbHVhdGUoKCkgPT4geyB0cnkgeyB3aW5kb3cudnBFeHBhbmRTZWN0aW9uKCdsaWJyYXJ5Jyk7IH0gY2F0Y2ggKGUp
IHt9IH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNzAwKTsKICBjb25zdCBzdGFydCA9IGF3YWl0IGxhdGVyKCk7CiAgYXNz
ZXJ0LmRlZXBFcXVhbChzdGFydC5pZHMsIFsndmlkMDlhYmNkZWYnXSwgJ3RoZSBndWFyZCBzdGFydHMgd2l0aCBvbmUgV2F0Y2gg
bGF0ZXIgcm93LCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHN0YXJ0LmlkcykpOwoKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsK
ICAgIGNvbnN0IHJvd3MgPSBbLi4uZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI3BsTGlzdCA+IConKV0uZmlsdGVyKChlKSA9
PiAoZS50ZXh0Q29udGVudCB8fCAnJykuaW5jbHVkZXMoJ1dMTWl4JykpOwogICAgY29uc3Qgcm93ID0gcm93c1tyb3dzLmxlbmd0
aCAtIDFdOwogICAgY29uc3QgYiA9IHJvdyAmJiBbLi4ucm93LnF1ZXJ5U2VsZWN0b3JBbGwoJ2J1dHRvbicpXS5maW5kKChlKSA9
PiAvXk1vcmUvLnRlc3QoKGUudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKSkpOwogICAgaWYgKGIpIGIuY2xpY2soKTsKICB9KTsK
ICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDYwMCk7CiAgY29uc3QgcGFya2VkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAg
ICBjb25zdCBiID0gWy4uLmRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJy5wbC1tb3JlLW1lbnUgYnV0dG9uJyldLmZpbmQoKGUp
ID0+IChlLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkgPT09ICdUbyBXYXRjaCBsYXRlcicgJiYgZS5vZmZzZXRQYXJlbnQpOwog
ICAgaWYgKCFiKSByZXR1cm4gJ25vIGl0ZW0nOwogICAgYi5jbGljaygpOwogICAgcmV0dXJuICdvayc7CiAgfSk7CiAgYXNzZXJ0
LmVxdWFsKHBhcmtlZCwgJ29rJywgJ3RoZSBNb3JlIG1lbnUgb2ZmZXJzIFRvIFdhdGNoIGxhdGVyJyk7CiAgYXdhaXQgcC53YWl0
Rm9yVGltZW91dCg5MDApOwogIGNvbnN0IGFmdGVyUGFyayA9IGF3YWl0IGxhdGVyKCk7CiAgYXNzZXJ0LmRlZXBFcXVhbChhZnRl
clBhcmsuaWRzLCBbJ3ZpZDA5YWJjZGVmJywgJ3ZpZDAwYWJjZGVmJywgJ3ZpZDAxYWJjZGVmJ10sICd0aGUgdHdvIHZpZGVvcyBh
cmUgcGFya2VkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KGFmdGVyUGFyay5pZHMpKTsKCiAgY29uc3QgdW5kb25lID0gYXdhaXQg
cC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwVG9hc3QnKTsKICAgIGNv
bnN0IGIgPSB0ICYmIFsuLi50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2J1dHRvbiwgW3JvbGU9ImJ1dHRvbiJdJyldLmZpbmQoKGUpID0+
IC91bmRvL2kudGVzdCgoZS50ZXh0Q29udGVudCB8fCAnJykgKyAoZS5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnKSB8fCAnJykp
KTsKICAgIGlmICghYikgcmV0dXJuICdubyBjaGlwJzsKICAgIGIuY2xpY2soKTsKICAgIHJldHVybiAndW5kbyc7CiAgfSk7CiAg
YXNzZXJ0LmVxdWFsKHVuZG9uZSwgJ3VuZG8nLCAndGhlIHBhcmtlZCB0b2FzdCBvZmZlcnMgVW5kbycpOwogIGF3YWl0IHAud2Fp
dEZvclRpbWVvdXQoMTIwMCk7CiAgY29uc3QgYWZ0ZXJVbmRvID0gYXdhaXQgbGF0ZXIoKTsKICBhc3NlcnQuZGVlcEVxdWFsKGFm
dGVyVW5kby5pZHMsIFsndmlkMDlhYmNkZWYnXSwgJ1VuZG8gbGVhdmVzIFdhdGNoIGxhdGVyIHdpdGggdGhlIHJvdyBpdCBoYWQs
IGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXJVbmRvLmlkcykpOwoKICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2Rv
bWNvbnRlbnRsb2FkZWQnIH0pOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBu
dWxsLCB7IHRpbWVvdXQ6IDkwMDAwIH0pLmNhdGNoKCgpID0+IHt9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE0MDApOwog
IGNvbnN0IGFmdGVyUmVsb2FkID0gYXdhaXQgbGF0ZXIoKTsKICBhc3NlcnQuZGVlcEVxdWFsKGFmdGVyUmVsb2FkLmlkcywgWyd2
aWQwOWFiY2RlZiddLCAnYW5kIHRoZSBwYXJrZWQgcm93cyBzdGF5IGdvbmUgYWZ0ZXIgYSByZWxvYWQsIGdvdCAnICsgSlNPTi5z
dHJpbmdpZnkoYWZ0ZXJSZWxvYWQuaWRzKSk7CiAgY29uc29sZS5sb2coJ1BBU1MgdGhlIFVuZG8gdW5kZXIgVG8gV2F0Y2ggbGF0
ZXIgcmVtb3ZlcyB0aGUgcGFya2VkIHJvd3MgZnJvbSB0aGUgc3RvcmUsIG5vdCBvbmx5IGZyb20gdGhlIGNhcmQnKTsKfSk7Cg==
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
    print('prep: watch-later-undo-removes-the-parked-rows (%s -> %s)' % (base1, cur))

write(G, base64.b64decode(''.join(GUARD_B64.split())).decode())

# the prep is run from outside the tree, so it writes itself in for the commit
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
