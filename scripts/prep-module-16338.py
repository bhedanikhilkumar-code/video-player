#!/usr/bin/env python3
"""Round 16338 (w2, kit): clear-everything-counts-the-unpinned-rows-the-size-set-aside."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16338'
G = 'tests/round16338-clear-everything-counts-the-unpinned-rows-the-size-set-aside.browser.cjs'
PREP = 'scripts/prep-module-16338.py'
MARK = 'storeUnpinTODAY'
HUNKS = [('pin-only answer', '    if (snap.length && kept7391.length === snap.length) { window.toastFail9064(T("Every row in history is pinned - unpin one first.")); return; }', '    /* Round ROUNDNNN (w2): the pin-only answer read the rows the list draws, and the rows the size sets aside are in the\n       device\'s history too - so a history whose drawn rows are all pinned refused the clear with "Every row in history\n       is pinned - unpin one first." while five unpinned rows sat in the store (measured at 390x844, size 20, 20 drawn\n       rows pinned and 5 set aside unpinned: nothing removed, store 25). The unpinned rows the size set aside are counted\n       here, so the clear takes them and the note says how many. */\n    var storeUnpinTODAY = 0;\n    if (snap.length && kept7391.length === snap.length) {\n      try { var rawPinTODAY = JSON.parse(localStorage.getItem(LIB_KEY) || "null"); if (rawPinTODAY && Array.isArray(rawPinTODAY.hist)) { storeUnpinTODAY = rawPinTODAY.hist.filter(function (x) { return x && x.id && x.keep320 !== true && !snap.some(function (y) { return y && y.id === x.id; }); }).length; } } catch (ePinTODAY) { storeUnpinTODAY = 0; }\n      if (!storeUnpinTODAY) { window.toastFail9064(T("Every row in history is pinned - unpin one first.")); return; }\n    }'), ('cleared count', '(function(){var CLEARED = snap.length - kept7391.length;', '(function(){var CLEARED = snap.length - kept7391.length + storeUnpinTODAY;')]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gUm91bmQgMTYzMzggKHczMSk6IENsZWFyIGV2ZXJ5dGhpbmcgY291bnRzIHRoZSB1bnBpbm5lZCByb3dzIHRoZSBzaXplIHNl
dCBhc2lkZS4KLy8KLy8gTWVhc3VyZWQgb24gdGhlIHRpcCB0aGF0IGNhcnJpZXMgMTYyOTQgYXQgMzkweDg0NCwgdGhlIGhpc3Rv
cnkgc2l6ZSBhdCAyMCwgdGhlIHN0b3JlIGhvbGRpbmcgMjAgcGlubmVkIHJvd3MgYW5kIDUKLy8gdW5waW5uZWQgcm93cyB0aGUg
c2l6ZSBzZXQgYXNpZGU6ICJDbGVhciBldmVyeXRoaW5nIiBzYWlkICJFdmVyeSByb3cgaW4gaGlzdG9yeSBpcyBwaW5uZWQgLSB1
bnBpbiBvbmUgZmlyc3QuIiBhbmQKLy8gcmVtb3ZlZCBub3RoaW5nIC0gdGhlIHN0b3JlIGNhbWUgYmFjayB3aXRoIGFsbCAyNSBy
b3dzLCBmaXZlIG9mIHRoZW0gdW5waW5uZWQuCi8vCi8vIFRoZSBndWFyZCBwaW5zLCBhdCAzOTAgYW5kIGF0IDMyMDogdGhlIGNs
ZWFyIGdvZXMgYWhlYWQgb3ZlciBhIGhpc3Rvcnkgd2hvc2UgZHJhd24gcm93cyBhcmUgYWxsIHBpbm5lZCBidXQgd2hvc2Ugc3Rv
cmUKLy8gaG9sZHMgZml2ZSB1bnBpbm5lZCByb3dzLCB0aGUgZml2ZSBsZWF2ZSB0aGUgZGV2aWNlLCB0aGUgcGlubmVkIHR3ZW50
eSBzdGF5IGFuZCB0aGUgbm90ZSBjb3VudHMgdGhlIGZpdmUgLSBhbmQgYQovLyBoaXN0b3J5IHdoZXJlIGV2ZXJ5IHJvdyByZWFs
bHkgaXMgcGlubmVkIHN0aWxsIHJlZnVzZXMuCi8vIEdVQVJELUJVREdFVDogMjQwIHMKY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgn
bm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKY29uc3QgaGFybmVzcyA9IHJl
cXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKTsKcHJvY2Vzcy5jaGRpcihwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7
Cgpjb25zdCBub3cgPSBEYXRlLm5vdygpOwovLyAyMCBwaW5uZWQgcm93cyBkcmF3biwgYW5kIDUgdW5waW5uZWQgcm93cyB0aGUg
c2l6ZSBvZiAyMCBzZXRzIGFzaWRlCmZ1bmN0aW9uIG1peGVkKCkgewogIGNvbnN0IGggPSBbXTsKICBmb3IgKGxldCBpID0gMDsg
aSA8IDIwOyBpKyspIGgucHVzaCh7IGlkOiAncGludmlkJyArIFN0cmluZyhpKS5wYWRTdGFydCg1LCAnMCcpLCB0aXRsZTogJ3Bp
bm5lZCB2aWRlbyAnICsgaSwgdHM6IG5vdyAtIGkgKiA2MDAwMCwgdDogNDAsIGR1cjogNjAwLCBkb25lOiBmYWxzZSwga2VlcDMy
MDogdHJ1ZSB9KTsKICBmb3IgKGxldCBpID0gMDsgaSA8IDU7IGkrKykgaC5wdXNoKHsgaWQ6ICdmcmVldmlkJyArIFN0cmluZyhp
KS5wYWRTdGFydCg0LCAnMCcpLCB0aXRsZTogJ3VucGlubmVkIHZpZGVvICcgKyBpLCB0czogbm93IC0gKGkgKyAxKSAqIDcyMDAw
MDAsIHQ6IDQwLCBkdXI6IDYwMCwgZG9uZTogZmFsc2UgfSk7CiAgcmV0dXJuIGg7Cn0KLy8gZXZlcnkgcm93IG9uIHRoZSBkZXZp
Y2UgaXMgcGlubmVkLCB0aGUgc2V0LWFzaWRlIG9uZXMgdG9vCmZ1bmN0aW9uIGFsbFBpbm5lZCgpIHsKICBjb25zdCBoID0gbWl4
ZWQoKTsKICBoLmZvckVhY2goKHgpID0+IHsgeC5rZWVwMzIwID0gdHJ1ZTsgfSk7CiAgcmV0dXJuIGg7Cn0KCihhc3luYyAoKSA9
PiB7CiAgYXdhaXQgaGFybmVzcyhhc3luYyAoeyBwLCBib290IH0pID0+IHsKICAgIGF3YWl0IGJvb3QoKTsKICAgIGNvbnN0IHNl
ZWQgPSBhc3luYyAoaCkgPT4gewogICAgICBhd2FpdCBwLmV2YWx1YXRlKChyb3dzKSA9PiB7CiAgICAgICAgbG9jYWxTdG9yYWdl
LmNsZWFyKCk7CiAgICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXRvdXIudjEnLCAnMScpOwogICAgICAgIGxvY2FsU3Rv
cmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgaGlzdENhcDM5NTogMjAgfSkp
OwogICAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkoeyBxdWV1ZTogW10s
IGZhdnM6IFtdLCBsYXRlcjogW10sIGhpc3Q6IHJvd3MsIHFjdXI6IDAgfSkpOwogICAgICB9LCBoKTsKICAgICAgYXdhaXQgcC5y
ZWxvYWQoeyB3YWl0VW50aWw6ICdkb21jb250ZW50bG9hZGVkJyB9KTsKICAgICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkg
PT4gZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI2hpc3RMaXN0IGxpW2RhdGEtdmlkXScpLmxlbmd0aCA+IDAsIG51bGwsIHsg
dGltZW91dDogNjAwMDAgfSk7CiAgICAgIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBjID0gZG9jdW1lbnQuZ2V0RWxl
bWVudEJ5SWQoJ3ZwVG9hc3RDbG9zZScpOyBpZiAoYykgYy5jbGljaygpOyB3aW5kb3cudnBDb25maXJtID0gYXN5bmMgKCkgPT4g
dHJ1ZTsgfSk7CiAgICB9OwogICAgY29uc3Qgc3RvcmVkID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7IHRyeSB7IGNvbnN0IHMg
PSBKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1saWJyYXJ5LnYxJykgfHwgJ251bGwnKTsgcmV0dXJuIHMgJiYg
QXJyYXkuaXNBcnJheShzLmhpc3QpID8gcy5oaXN0IDogW107IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIFtdOyB9IH0pOwogICAgY29u
c3Qgbm90ZSA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gbmV3IFByb21pc2UoKHIpID0+IHsKICAgICAgY29uc3QgdDAgPSBEYXRl
Lm5vdygpOwogICAgICBjb25zdCB0aWNrID0gKCkgPT4gewogICAgICAgIGNvbnN0IHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJ
ZCgndnBUb2FzdCcpOwogICAgICAgIGNvbnN0IHMgPSB0ID8gKHQudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKSA6ICcnOwogICAg
ICAgIGlmICgvSGlzdG9yeSBjbGVhcmVkfEV2ZXJ5IHJvdyBpbiBoaXN0b3J5IGlzIHBpbm5lZC8udGVzdChzKSB8fCBEYXRlLm5v
dygpIC0gdDAgPiA4MDAwKSByZXR1cm4gcihzKTsKICAgICAgICBzZXRUaW1lb3V0KHRpY2ssIDIwMCk7CiAgICAgIH07CiAgICAg
IHRpY2soKTsKICAgIH0pKTsKCiAgICBmb3IgKGNvbnN0IHdpZHRoIG9mIFszOTAsIDMyMF0pIHsKICAgICAgYXdhaXQgcC5zZXRW
aWV3cG9ydFNpemUoeyB3aWR0aCwgaGVpZ2h0OiA4NDQgfSk7CiAgICAgIGF3YWl0IHNlZWQobWl4ZWQoKSk7CiAgICAgIGFzc2Vy
dC5lcXVhbCgoYXdhaXQgc3RvcmVkKCkpLmxlbmd0aCwgMjUsICcoJyArIHdpZHRoICsgJykgdGhlIHN0b3JlIGhvbGRzIHR3ZW50
eSBwaW5uZWQgcm93cyBhbmQgZml2ZSB1bnBpbm5lZCBvbmVzJyk7CiAgICAgIGF3YWl0IHAuY2xpY2soJyNjbGVhckhpc3RCdG4n
KTsKICAgICAgY29uc3Qgc2FpZCA9IGF3YWl0IG5vdGUoKTsKICAgICAgYXNzZXJ0Lm9rKCEvRXZlcnkgcm93IGluIGhpc3Rvcnkg
aXMgcGlubmVkLy50ZXN0KHNhaWQpLCAnKCcgKyB3aWR0aCArICcpIHRoZSBjbGVhciBkb2VzIG5vdCByZWZ1c2UgYSBoaXN0b3J5
IHdpdGggZml2ZSB1bnBpbm5lZCByb3dzOiAnICsgSlNPTi5zdHJpbmdpZnkoc2FpZCkpOwogICAgICBhc3NlcnQubWF0Y2goc2Fp
ZCwgL0hpc3RvcnkgY2xlYXJlZC8sICcoJyArIHdpZHRoICsgJykgdGhlIGNsZWFyIHNheXMgaXQgd2VudDogJyArIEpTT04uc3Ry
aW5naWZ5KHNhaWQpKTsKICAgICAgYXNzZXJ0Lm1hdGNoKHNhaWQsIC81IHZpZGVvcy8sICcoJyArIHdpZHRoICsgJykgYW5kIGNv
dW50cyB0aGUgZml2ZSB1bnBpbm5lZCByb3dzIHRoZSBzaXplIHNldCBhc2lkZTogJyArIEpTT04uc3RyaW5naWZ5KHNhaWQpKTsK
ICAgICAgY29uc3QgYWZ0ZXIgPSBhd2FpdCBzdG9yZWQoKTsKICAgICAgYXNzZXJ0LmVxdWFsKGFmdGVyLmZpbHRlcigoeCkgPT4g
eC5rZWVwMzIwICE9PSB0cnVlKS5sZW5ndGgsIDAsICcoJyArIHdpZHRoICsgJykgdGhlIGZpdmUgdW5waW5uZWQgcm93cyBsZWZ0
IHRoZSBkZXZpY2U6ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlci5sZW5ndGgpKTsKICAgICAgYXNzZXJ0LmVxdWFsKGFmdGVyLmZp
bHRlcigoeCkgPT4geC5rZWVwMzIwID09PSB0cnVlKS5sZW5ndGgsIDIwLCAnKCcgKyB3aWR0aCArICcpIGFuZCB0aGUgcGlubmVk
IHR3ZW50eSBzdGF5OiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIubGVuZ3RoKSk7CiAgICB9CgogICAgLy8gYSBoaXN0b3J5IHdo
ZXJlIGV2ZXJ5IHJvdyByZWFsbHkgaXMgcGlubmVkIHN0aWxsIHJlZnVzZXMKICAgIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsg
d2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgICBhd2FpdCBzZWVkKGFsbFBpbm5lZCgpKTsKICAgIGF3YWl0IHAuY2xpY2so
JyNjbGVhckhpc3RCdG4nKTsKICAgIGNvbnN0IHNhaWRQaW4gPSBhd2FpdCBub3RlKCk7CiAgICBhc3NlcnQubWF0Y2goc2FpZFBp
biwgL0V2ZXJ5IHJvdyBpbiBoaXN0b3J5IGlzIHBpbm5lZC8sICdhIGhpc3Rvcnkgd2hlcmUgZXZlcnkgcm93IGlzIHBpbm5lZCBz
dGlsbCByZWZ1c2VzOiAnICsgSlNPTi5zdHJpbmdpZnkoc2FpZFBpbikpOwogICAgYXNzZXJ0LmVxdWFsKChhd2FpdCBzdG9yZWQo
KSkubGVuZ3RoLCAyNSwgJ2FuZCBub3RoaW5nIHdhcyByZW1vdmVkOiAnICsgSlNPTi5zdHJpbmdpZnkoKGF3YWl0IHN0b3JlZCgp
KS5sZW5ndGgpKTsKICAgIGNvbnNvbGUubG9nKCdQQVNTIGNsZWFyLWV2ZXJ5dGhpbmctY291bnRzLXRoZS11bnBpbm5lZC1yb3dz
LXRoZS1zaXplLXNldC1hc2lkZTogdGhlIGNsZWFyIHRha2VzIHRoZW0gYW5kIGtlZXBzIHRoZSBwaW5uZWQgcm93cywgYXQgMzkw
IGFuZCBhdCAzMjAnKTsKICB9KTsKfSkoKS5jYXRjaCgoZSkgPT4geyBjb25zb2xlLmVycm9yKGUgJiYgZS5zdGFjayB8fCBlKTsg
cHJvY2Vzcy5leGl0KDEpOyB9KTsK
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
    print('prep: clear-everything-counts-the-unpinned-rows-the-size-set-aside (%s -> %s)' % (base1, cur))

write(G, base64.b64decode(''.join(GUARD_B64.split())).decode())

FILES = ['index.html', 'package.json', cur, 'scripts/bundles.manifest', G, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)
