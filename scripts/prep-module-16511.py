#!/usr/bin/env python3
"""Round 16511 (w2, kit): copy-undo-forgets-the-copy."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16511'
G = 'tests/round16511-copy-undo-forgets-the-copy.browser.cjs'
PREP = 'scripts/prep-module-16511.py'
MARK = 'Round 16511'
HUNKS = [('the copy undo drops the write mark before it saves', 'toastUndo(T("Copy made:") + " \\"" + nm + "\\"", function () {\n          var ci = playlists.indexOf(cp); if (ci >= 0) playlists.splice(ci, 1);\n          savePlaylists(); renderPlaylists();\n        }, T("Copy removed"));', '/* Round ROUNDNNN (w2): this Undo took the copy off the card and said "Copy removed", but the save under it merged the\n           store back: the mark that says this tab wrote the copy a moment ago was still set, so the merge read the copy\n           as another tab\'s and put it back. Measured at 390x844: after Undo the card showed one playlist, the store held\n           two, and a reload showed both. The mark is dropped first, the way Split\'s Undo and the delete chip already do,\n           and a refused save puts the copy back and says why instead of claiming it was removed. */\n        toastUndo(T("Copy made:") + " \\"" + nm + "\\"", function () {\n          var ci = playlists.indexOf(cp); if (ci >= 0) playlists.splice(ci, 1);\n          plForget7473(nm);\n          var okCpy37469 = savePlaylists(); renderPlaylists();\n          if (okCpy37469 === false) {\n            if (ci >= 0 && playlists.indexOf(cp) < 0) playlists.splice(Math.min(ci, playlists.length), 0, cp);\n            renderPlaylists();\n            window.toastFail9064(T("Could not save - the browser would not store it. Free some space or allow storage for this site, then try again."));\n          }\n        }, T("Copy removed"));')]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAyMDAgcyAtIGl0IGJvb3RzIHRoZSBwYWdlLCBtYWtlcyBhIGNvcHksIHByZXNzZXMgVW5kbywgYW5k
IGJvb3RzIG9uY2UgbW9yZSB0byByZWFkIHdoYXQgYSByZWxvYWQgc2hvd3MuCi8vIFJ1bjogbm9kZSB0ZXN0cy9yb3VuZDE2NTEx
LWNvcHktdW5kby1mb3JnZXRzLXRoZS1jb3B5LmJyb3dzZXIuY2pzCi8vIFJvdW5kIDE2NTExICh3Mik6IHRoZSBVbmRvIHVuZGVy
ICJNYWtlIGEgY29weSIgdG9vayB0aGUgY29weSBvZmYgdGhlIGNhcmQgYW5kIHNhaWQgIkNvcHkgcmVtb3ZlZCIsIGJ1dCB0aGUg
c2F2ZSBhZnRlciBpdAovLyBtZXJnZWQgdGhlIHN0b3JlIGJhY2sgYW5kIHRoZSBjb3B5IHJldHVybmVkIG9uIHRoZSBuZXh0IGxv
YWQuIE1lYXN1cmVkIGF0IDM5MHg4NDQgb24gdGhlIGJhc2U6IENvcHlNaXggLT4gTWFrZSBhIGNvcHkgLT4KLy8gVW5kbyAtPiB0
aGUgY2FyZCBzaG93ZWQgb25lIHBsYXlsaXN0LCB0aGUgc3RvcmUgaGVsZCB0d28sIGFuZCBhIHJlbG9hZCBzaG93ZWQgYm90aCBh
Z2Fpbi4gVGhlIFVuZG8gZHJvcHMgdGhlIG1hcmsgdGhhdAovLyB0ZWxscyB0aGUgbWVyZ2UgdGhpcyB0YWIgd3JvdGUgdGhlIGNv
cHkganVzdCBub3csIHRoZSBzYW1lIGZpeCBTcGxpdCdzIFVuZG8gYWxyZWFkeSBjYXJyaWVzLgpjb25zdCBhc3NlcnQgPSByZXF1
aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKCnByb2Nlc3MuY2hkaXIoX19kaXJuYW1lICsgJy8uLicpOwpyZXF1aXJlKCcuL3Jv
dW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3
aWR0aDogMzkwLCBoZWlnaHQ6IDg0NCB9KTsKICBhd2FpdCBwLmFkZEluaXRTY3JpcHQoKCkgPT4gewogICAgdHJ5IHsKICAgICAg
aWYgKCFsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtZ3VhcmQtc2VlZGVkJykpIHsKICAgICAgICBPYmplY3Qua2V5cyhsb2NhbFN0
b3JhZ2UpLmZvckVhY2goKGspID0+IHsgaWYgKGsuaW5kZXhPZigndnAtJykgPT09IDApIGxvY2FsU3RvcmFnZS5yZW1vdmVJdGVt
KGspOyB9KTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtZ3VhcmQtc2VlZGVkJywgJzEnKTsKICAgICAgICBsb2Nh
bFN0b3JhZ2Uuc2V0SXRlbSgndnAtdG91ci52MScsICcxJyk7CiAgICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXByZWZz
LnYxJywgSlNPTi5zdHJpbmdpZnkoeyBsYW5nOiAnZW4nLCBsYW5nUGljazM2MDogdHJ1ZSwgbG93RnhIaW50ZWQ6IHRydWUgfSkp
OwogICAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wbGF5bGlzdHMudjEnLCBKU09OLnN0cmluZ2lmeShbeyBuYW1lOiAn
Q29weU1peCcsIGl0ZW1zOiBbCiAgICAgICAgICB7IGlkOiAndmlkMDBhYmNkZWYnLCB0aXRsZTogJ1YgMCcgfSwgeyBpZDogJ3Zp
ZDAxYWJjZGVmJywgdGl0bGU6ICdWIDEnIH0sIHsgaWQ6ICd2aWQwMmFiY2RlZicsIHRpdGxlOiAnViAyJyB9CiAgICAgICAgXSB9
XSkpOwogICAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkoeyBxdWV1ZTog
W10sIGhpc3Q6IFtdLCBsYXRlcjogW10sIGZhdnM6IFtdIH0pKTsKICAgICAgfQogICAgfSBjYXRjaCAoZSkge30KICB9KTsKICBj
b25zdCByZWFkID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBwbHMgPSBKU09OLnBhcnNlKGxvY2FsU3RvcmFn
ZS5nZXRJdGVtKCd2cC1wbGF5bGlzdHMudjEnKSB8fCAnW10nKTsKICAgIGNvbnN0IHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJ
ZCgndnBUb2FzdCcpOwogICAgY29uc3QgbmFtZXMgPSBbLi4uZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI3BsTGlzdCAucGwt
bmFtZScpXS5tYXAoKGUpID0+IChlLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkpOwogICAgcmV0dXJuIHsgc3RvcmU6IHBscy5t
YXAoKHgpID0+IHgubmFtZSksIGNhcmQ6IG5hbWVzLCB0b2FzdDogdCA/IHQudGV4dENvbnRlbnQudHJpbSgpLnNsaWNlKDAsIDEy
MCkgOiAnJyB9OwogIH0pOwogIGNvbnN0IG9wZW5MaWJyYXJ5ID0gYXN5bmMgKCkgPT4gewogICAgYXdhaXQgcC5ldmFsdWF0ZSgo
KSA9PiB7IHRyeSB7IHdpbmRvdy52cEV4cGFuZFNlY3Rpb24oJ2xpYnJhcnknKTsgfSBjYXRjaCAoZSkge30gfSk7CiAgICBhd2Fp
dCBwLndhaXRGb3JUaW1lb3V0KDcwMCk7CiAgfTsKCiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTYw
MCk7CiAgYXdhaXQgb3BlbkxpYnJhcnkoKTsKICBjb25zdCBzdGFydCA9IGF3YWl0IHJlYWQoKTsKICBhc3NlcnQuZGVlcEVxdWFs
KHN0YXJ0LnN0b3JlLCBbJ0NvcHlNaXgnXSwgJ3RoZSBndWFyZCBzdGFydHMgZnJvbSBvbmUgcGxheWxpc3QsIGdvdCAnICsgSlNP
Ti5zdHJpbmdpZnkoc3RhcnQuc3RvcmUpKTsKCiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCByb3dzID0gWy4u
LmRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJyNwbExpc3QgPiAqJyldLmZpbHRlcigoZSkgPT4gKGUudGV4dENvbnRlbnQgfHwg
JycpLmluY2x1ZGVzKCdDb3B5TWl4JykpOwogICAgY29uc3Qgcm93ID0gcm93c1tyb3dzLmxlbmd0aCAtIDFdOwogICAgY29uc3Qg
YiA9IHJvdyAmJiBbLi4ucm93LnF1ZXJ5U2VsZWN0b3JBbGwoJ2J1dHRvbicpXS5maW5kKChlKSA9PiAvXk1vcmUvLnRlc3QoKGUu
dGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKSkpOwogICAgaWYgKGIpIGIuY2xpY2soKTsKICB9KTsKICBhd2FpdCBwLndhaXRGb3JU
aW1lb3V0KDYwMCk7CiAgY29uc3QgbWFkZSA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgYiA9IFsuLi5kb2N1
bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcucGwtbW9yZS1tZW51IGJ1dHRvbicpXS5maW5kKChlKSA9PiAoZS50ZXh0Q29udGVudCB8
fCAnJykudHJpbSgpID09PSAnTWFrZSBhIGNvcHknICYmIGUub2Zmc2V0UGFyZW50KTsKICAgIGlmICghYikgcmV0dXJuICdubyBp
dGVtJzsKICAgIGIuY2xpY2soKTsKICAgIHJldHVybiAnb2snOwogIH0pOwogIGFzc2VydC5lcXVhbChtYWRlLCAnb2snLCAndGhl
IE1vcmUgbWVudSBvZmZlcnMgTWFrZSBhIGNvcHknKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDkwMCk7CiAgY29uc3QgY29w
aWVkID0gYXdhaXQgcmVhZCgpOwogIGFzc2VydC5kZWVwRXF1YWwoY29waWVkLnN0b3JlLnNsaWNlKCkuc29ydCgpLCBbJ0NvcHlN
aXgnLCAnQ29weU1peCBjb3B5J10sICd0aGUgY29weSBpcyBpbiB0aGUgc3RvcmUgYmVmb3JlIFVuZG8sIGdvdCAnICsgSlNPTi5z
dHJpbmdpZnkoY29waWVkLnN0b3JlKSk7CgogIGNvbnN0IHVuZG9uZSA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29u
c3QgdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0Jyk7CiAgICBjb25zdCBiID0gdCAmJiBbLi4udC5xdWVyeVNl
bGVjdG9yQWxsKCdidXR0b24sIFtyb2xlPSJidXR0b24iXScpXS5maW5kKChlKSA9PiAvdW5kby9pLnRlc3QoKGUudGV4dENvbnRl
bnQgfHwgJycpICsgKGUuZ2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJykgfHwgJycpKSk7CiAgICBpZiAoIWIpIHJldHVybiAnbm8g
Y2hpcCc7CiAgICBiLmNsaWNrKCk7CiAgICByZXR1cm4gJ3VuZG8nOwogIH0pOwogIGFzc2VydC5lcXVhbCh1bmRvbmUsICd1bmRv
JywgJ3RoZSBjb3B5IHRvYXN0IG9mZmVycyBVbmRvJyk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMjAwKTsKICBjb25zdCBh
ZnRlciA9IGF3YWl0IHJlYWQoKTsKICBhc3NlcnQuZGVlcEVxdWFsKGFmdGVyLnN0b3JlLCBbJ0NvcHlNaXgnXSwgJ1VuZG8gbGVh
dmVzIHRoZSBzdG9yZSB3aXRoIG9uZSBwbGF5bGlzdCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlci5zdG9yZSkpOwoKICBh
d2FpdCBwLnJlbG9hZCh7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnIH0pOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9u
KCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxsLCB7IHRpbWVvdXQ6IDkwMDAwIH0pLmNhdGNoKCgpID0+IHt9KTsKICBh
d2FpdCBwLndhaXRGb3JUaW1lb3V0KDEyMDApOwogIGF3YWl0IG9wZW5MaWJyYXJ5KCk7CiAgY29uc3QgcmVsb2FkZWQgPSBhd2Fp
dCByZWFkKCk7CiAgYXNzZXJ0LmRlZXBFcXVhbChyZWxvYWRlZC5zdG9yZSwgWydDb3B5TWl4J10sICdhbmQgdGhlIGNvcHkgc3Rh
eXMgZ29uZSBhZnRlciBhIHJlbG9hZCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShyZWxvYWRlZC5zdG9yZSkpOwogIGFzc2VydC5k
ZWVwRXF1YWwocmVsb2FkZWQuY2FyZCwgWydDb3B5TWl4J10sICdhbmQgdGhlIGNhcmQgc2hvd3Mgb25lIHBsYXlsaXN0IGFmdGVy
IGEgcmVsb2FkLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHJlbG9hZGVkLmNhcmQpKTsKICBjb25zb2xlLmxvZygnUEFTUyBVbmRv
IHVuZGVyIE1ha2UgYSBjb3B5IHJlbW92ZXMgdGhlIGNvcHkgZnJvbSB0aGUgc3RvcmUsIG5vdCBvbmx5IGZyb20gdGhlIGNhcmQn
KTsKfSk7Cg==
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
    print('prep: copy-undo-forgets-the-copy (%s -> %s)' % (base1, cur))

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
