#!/usr/bin/env python3
"""Round 16316 (w2, kit from w31): Clear watched reaches the rows the size set aside."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16316'
G = 'tests/round16316-clear-watched-reaches-the-rows-the-size-set-aside.browser.cjs'
PREP = 'scripts/prep-module-16316.py'
MARK = 'doneHeldIdsTODAY'
A_ONE = '    var snap = lib.hist.slice();\n    var keep = lib.hist.filter(function (x) { return !(x && x.done === true) || x.keep320 === true; });'
N_ONE = '    /* Round 16316 (w31): the chip walked the rows the list draws, and the rows the size sets aside are in the\n       device\'s history too - so five finished rows sat in the store while the line said "No finished videos in\n       history." (measured at 390x844, size 20: store 25, 5 of them finished, nothing removed). They go into the\n       list first and that list is written down, so the filter below takes them with the rest. */\n    var doneHeldIdsTODAY = [];\n    if (typeof histHeldNow395 === "function") { var doneHeldTODAY = histHeldNow395().filter(function (x) { return x && x.done === true; }); if (doneHeldTODAY.length) { doneHeldIdsTODAY = doneHeldTODAY.map(function (x) { return x.id; }); lib.hist = lib.hist.concat(doneHeldTODAY); saveLib(); } }\n    var snap = lib.hist.slice();\n    var keep = lib.hist.filter(function (x) { return !(x && x.done === true) || x.keep320 === true; });'
A_TWO = '    lib.hist = keep; var okLib7439_11 = saveLib(); renderLib();'
N_TWO = '    lib.hist = keep;\n    /* Round 16316 (w31): the set-aside rows this chip wrote down a moment ago are removed on purpose now - without\n       this the save keeps a row this tab wrote in the same breath and the five finished rows stayed in the store\n       after the toast said they were gone. */\n    if (doneHeldIdsTODAY.length && typeof libWroteDrop7472 === "function") libWroteDrop7472(doneHeldIdsTODAY);\n    var okLib7439_11 = saveLib(); renderLib();'
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gUm91bmQgMTYzMTYgKHczMSk6IENsZWFyIHdhdGNoZWQgcmVhY2hlcyB0aGUgcm93cyB0aGUgc2l6ZSBzZXQgYXNpZGUuCi8v
Ci8vIE1lYXN1cmVkIG9uIHRoZSB0aXAgdGhhdCBjYXJyaWVzIDE2Mjc4IGF0IDM5MHg4NDQsIHRoZSBoaXN0b3J5IHNpemUgYXQg
MjAsIHRoZSBzdG9yZSBob2xkaW5nIDIwIHJvd3Mgbm90IGZpbmlzaGVkIGFuZAovLyA1IGZpbmlzaGVkIHJvd3MgdGhlIHNpemUg
c2V0IGFzaWRlOiAiQ2xlYXIgd2F0Y2hlZCIgc2FpZCAiTm8gZmluaXNoZWQgdmlkZW9zIGluIGhpc3RvcnkuIiBhbmQgcmVtb3Zl
ZCBub3RoaW5nIC0gdGhlCi8vIHN0b3JlIGNhbWUgYmFjayB3aXRoIGFsbCAyNSByb3dzLCB0aGUgZml2ZSBmaW5pc2hlZCBvbmVz
IHN0aWxsIGluIGl0LgovLwovLyBUaGUgZ3VhcmQgcGlucywgYXQgMzkwIGFuZCBhdCAzMjA6IHRoZSBsaW5lIGRvZXMgbm90IGNh
bGwgYSBoaXN0b3J5IHdpdGggZml2ZSBmaW5pc2hlZCByb3dzIGVtcHR5LCB0aGUgdG9hc3QgY291bnRzIHRoZQovLyBmaXZlIGl0
IHJlbW92ZWQsIHRoZSBzdG9yZSBubyBsb25nZXIgaG9sZHMgdGhlbSwgdGhlIHR3ZW50eSB1bmZpbmlzaGVkIHJvd3Mgc3RheSAt
IGFuZCBhIGhpc3Rvcnkgd2l0aCBub3RoaW5nIGZpbmlzaGVkCi8vIHN0aWxsIHNheXMgc28uCi8vIEdVQVJELUJVREdFVDogMjQw
IHMKY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2Rl
OnBhdGgnKTsKY29uc3QgaGFybmVzcyA9IHJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKTsKcHJvY2Vzcy5jaGRpcihw
YXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKSk7Cgpjb25zdCBub3cgPSBEYXRlLm5vdygpOwovLyAyMCByb3dzIG5vdCBmaW5pc2hl
ZCwgbmV3ZXN0IGZpcnN0LCBhbmQgNSBmaW5pc2hlZCByb3dzIHRoZSBzaXplIG9mIDIwIHNldHMgYXNpZGUKZnVuY3Rpb24gc3Rv
cmUod2l0aEZpbmlzaGVkKSB7CiAgY29uc3QgaCA9IFtdOwogIGZvciAobGV0IGkgPSAwOyBpIDwgMjA7IGkrKykgaC5wdXNoKHsg
aWQ6ICduZXd2aWQnICsgU3RyaW5nKGkpLnBhZFN0YXJ0KDUsICcwJyksIHRpdGxlOiAncmVjZW50IHZpZGVvICcgKyBpLCB0czog
bm93IC0gaSAqIDYwMDAwLCB0OiA0MCwgZHVyOiA2MDAsIGRvbmU6IGZhbHNlIH0pOwogIGlmICh3aXRoRmluaXNoZWQpIGZvciAo
bGV0IGkgPSAwOyBpIDwgNTsgaSsrKSBoLnB1c2goeyBpZDogJ2ZpbnZpZCcgKyBTdHJpbmcoaSkucGFkU3RhcnQoNSwgJzAnKSwg
dGl0bGU6ICdmaW5pc2hlZCB2aWRlbyAnICsgaSwgdHM6IG5vdyAtIChpICsgMSkgKiAzNjAwMDAwLCB0OiAwLCBkdXI6IDYwMCwg
ZG9uZTogdHJ1ZSB9KTsKICByZXR1cm4gaDsKfQoKKGFzeW5jICgpID0+IHsKICBhd2FpdCBoYXJuZXNzKGFzeW5jICh7IHAsIGJv
b3QgfSkgPT4gewogICAgYXdhaXQgYm9vdCgpOwogICAgY29uc3Qgc2VlZCA9IGFzeW5jICh3aXRoRmluaXNoZWQpID0+IHsKICAg
ICAgYXdhaXQgcC5ldmFsdWF0ZSgoaCkgPT4gewogICAgICAgIGxvY2FsU3RvcmFnZS5jbGVhcigpOwogICAgICAgIGxvY2FsU3Rv
cmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJlZnMudjEn
LCBKU09OLnN0cmluZ2lmeSh7IGxhbmc6ICdlbicsIGhpc3RDYXAzOTU6IDIwIH0pKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0
SXRlbSgndnAtbGlicmFyeS52MScsIEpTT04uc3RyaW5naWZ5KHsgcXVldWU6IFtdLCBmYXZzOiBbXSwgbGF0ZXI6IFtdLCBoaXN0
OiBoLCBxY3VyOiAwIH0pKTsKICAgICAgfSwgc3RvcmUod2l0aEZpbmlzaGVkKSk7CiAgICAgIGF3YWl0IHAucmVsb2FkKHsgd2Fp
dFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IGRvY3VtZW50
LnF1ZXJ5U2VsZWN0b3JBbGwoJyNoaXN0TGlzdCBsaVtkYXRhLXZpZF0nKS5sZW5ndGggPiAwLCBudWxsLCB7IHRpbWVvdXQ6IDYw
MDAwIH0pOwogICAgICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgYyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2
cFRvYXN0Q2xvc2UnKTsgaWYgKGMpIGMuY2xpY2soKTsgd2luZG93LnZwQ29uZmlybSA9IGFzeW5jICgpID0+IHRydWU7IH0pOwog
ICAgfTsKICAgIGNvbnN0IHN0b3JlZCA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4geyB0cnkgeyBjb25zdCBzID0gSlNPTi5wYXJz
ZShsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtbGlicmFyeS52MScpIHx8ICdudWxsJyk7IHJldHVybiBzICYmIEFycmF5LmlzQXJy
YXkocy5oaXN0KSA/IHMuaGlzdCA6IFtdOyB9IGNhdGNoIChlKSB7IHJldHVybiBbXTsgfSB9KTsKCiAgICBmb3IgKGNvbnN0IHdp
ZHRoIG9mIFszOTAsIDMyMF0pIHsKICAgICAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aCwgaGVpZ2h0OiA4NDQgfSk7
CiAgICAgIGF3YWl0IHNlZWQodHJ1ZSk7CiAgICAgIGNvbnN0IGJlZm9yZSA9IGF3YWl0IHN0b3JlZCgpOwogICAgICBhc3NlcnQu
ZXF1YWwoYmVmb3JlLmxlbmd0aCwgMjUsICcoJyArIHdpZHRoICsgJykgdGhlIHN0b3JlIGhvbGRzIHR3ZW50eSB1bmZpbmlzaGVk
IHJvd3MgYW5kIGZpdmUgZmluaXNoZWQgb25lczogJyArIEpTT04uc3RyaW5naWZ5KGJlZm9yZS5sZW5ndGgpKTsKICAgICAgYXdh
aXQgcC5jbGljaygnI2hpc3REb25lQnRuJyk7CiAgICAgIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHsgY29uc3QgZSA9
IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsaWJFcnJvcicpOyBjb25zdCB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Zw
VG9hc3QnKTsgcmV0dXJuIChlICYmIC9maW5pc2hlZC8udGVzdChlLnRleHRDb250ZW50IHx8ICcnKSkgfHwgKHQgJiYgL2Zpbmlz
aGVkIHZpZGVvLy50ZXN0KHQudGV4dENvbnRlbnQgfHwgJycpKTsgfSwgbnVsbCwgeyB0aW1lb3V0OiAxNTAwMCB9KTsKICAgICAg
Y29uc3Qgc2FpZCA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgICAgIGNvbnN0IGUgPSBkb2N1bWVudC5nZXRFbGVtZW50
QnlJZCgnbGliRXJyb3InKSwgdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0Jyk7CiAgICAgICAgcmV0dXJuIHsg
bGluZTogZSA/IChlLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkgOiBudWxsLCB0b2FzdDogdCA/ICh0LnRleHRDb250ZW50IHx8
ICcnKS50cmltKCkgOiBudWxsIH07CiAgICAgIH0pOwogICAgICBhc3NlcnQub2soIS9ObyBmaW5pc2hlZCB2aWRlb3MgaW4gaGlz
dG9yeVwuLy50ZXN0KHNhaWQubGluZSB8fCAnJyksICcoJyArIHdpZHRoICsgJykgdGhlIGxpbmUgZG9lcyBub3QgY2FsbCBhIGhp
c3Rvcnkgd2l0aCBmaXZlIGZpbmlzaGVkIHJvd3MgZW1wdHk6ICcgKyBKU09OLnN0cmluZ2lmeShzYWlkKSk7CiAgICAgIGFzc2Vy
dC5tYXRjaChzYWlkLnRvYXN0IHx8ICcnLCAvXjUgZmluaXNoZWQgdmlkZW9zIHJlbW92ZWQgZnJvbSBoaXN0b3J5LywgJygnICsg
d2lkdGggKyAnKSB0aGUgdG9hc3QgY291bnRzIHRoZSBmaXZlIGZpbmlzaGVkIHJvd3M6ICcgKyBKU09OLnN0cmluZ2lmeShzYWlk
LnRvYXN0KSk7CiAgICAgIGNvbnN0IGFmdGVyID0gYXdhaXQgc3RvcmVkKCk7CiAgICAgIGFzc2VydC5lcXVhbChhZnRlci5maWx0
ZXIoKHgpID0+IHguZG9uZSA9PT0gdHJ1ZSkubGVuZ3RoLCAwLCAnKCcgKyB3aWR0aCArICcpIHRoZSBmaXZlIGZpbmlzaGVkIHJv
d3MgYXJlIGdvbmUgZnJvbSB0aGUgZGV2aWNlOiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIubGVuZ3RoKSk7CiAgICAgIGFzc2Vy
dC5lcXVhbChhZnRlci5sZW5ndGgsIDIwLCAnKCcgKyB3aWR0aCArICcpIGFuZCB0aGUgdHdlbnR5IHVuZmluaXNoZWQgcm93cyBz
dGF5OiAnICsgSlNPTi5zdHJpbmdpZnkoYWZ0ZXIubGVuZ3RoKSk7CiAgICB9CgogICAgLy8gYW5kIGEgaGlzdG9yeSB3aXRoIG5v
dGhpbmcgZmluaXNoZWQgc3RpbGwgc2F5cyBzbwogICAgYXdhaXQgcC5zZXRWaWV3cG9ydFNpemUoeyB3aWR0aDogMzkwLCBoZWln
aHQ6IDg0NCB9KTsKICAgIGF3YWl0IHNlZWQoZmFsc2UpOwogICAgYXdhaXQgcC5jbGljaygnI2hpc3REb25lQnRuJyk7CiAgICBh
d2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB7IGNvbnN0IGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbGliRXJyb3In
KTsgcmV0dXJuIGUgJiYgL2ZpbmlzaGVkLy50ZXN0KGUudGV4dENvbnRlbnQgfHwgJycpOyB9LCBudWxsLCB7IHRpbWVvdXQ6IDE1
MDAwIH0pOwogICAgY29uc3QgY2xlYW4gPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgZSA9IGRvY3VtZW50LmdldEVs
ZW1lbnRCeUlkKCdsaWJFcnJvcicpOyByZXR1cm4geyBsaW5lOiBlID8gKGUudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKSA6IG51
bGwgfTsgfSk7CiAgICBhc3NlcnQubWF0Y2goY2xlYW4ubGluZSB8fCAnJywgL15ObyBmaW5pc2hlZCB2aWRlb3MgaW4gaGlzdG9y
eVwuJC8sICdhIGhpc3Rvcnkgd2l0aCBub3RoaW5nIGZpbmlzaGVkIHN0aWxsIHNheXMgc286ICcgKyBKU09OLnN0cmluZ2lmeShj
bGVhbikpOwogICAgY29uc3Qga2VwdCA9IGF3YWl0IHN0b3JlZCgpOwogICAgYXNzZXJ0LmVxdWFsKGtlcHQubGVuZ3RoLCAyMCwg
J2FuZCBub3RoaW5nIHdhcyByZW1vdmVkOiAnICsgSlNPTi5zdHJpbmdpZnkoa2VwdC5sZW5ndGgpKTsKICAgIGNvbnNvbGUubG9n
KCdQQVNTIGNsZWFyLXdhdGNoZWQtcmVhY2hlcy10aGUtcm93cy10aGUtc2l6ZS1zZXQtYXNpZGU6IHRoZSBmaW5pc2hlZCByb3dz
IHRoZSBzaXplIHNldCBhc2lkZSBhcmUgcmVtb3ZlZCwgYXQgMzkwIGFuZCBhdCAzMjAnKTsKICB9KTsKfSkoKS5jYXRjaCgoZSkg
PT4geyBjb25zb2xlLmVycm9yKGUgJiYgZS5zdGFjayB8fCBlKTsgcHJvY2Vzcy5leGl0KDEpOyB9KTsK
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

# a leftover bundle from another lane's half-run is untracked in this tree: it is not this round's to keep, and two
# files for one number is a tree nobody can read (the landing refuses it as such). Tracked strays on the base are a
# refusal above; an untracked one is swept here. The page and the manifest are put back on the base's bytes first, so
# this prep writes them from the base on every run rather than from whatever the tree holds.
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
    for anchor, replacement, what in ((A_ONE, N_ONE, 'Clear watched'), (A_TWO, N_TWO, 'Clear watched save')):
        if s.count(anchor) != 1:
            sys.exit('prep: the %s anchor appears %d times' % (what, s.count(anchor)))
        s = s.replace(anchor, replacement, 1)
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
    print('prep: Clear watched reaches the rows the size set aside (%s -> %s)' % (base1, cur))

write(G, base64.b64decode(''.join(GUARD_B64.split())).decode())
# the prep is run from outside the tree (a reset inside the landing lock removes a tree copy), so it writes itself in
try:
    if os.path.abspath(__file__) != os.path.join(ROOT, PREP):
        io.open(os.path.join(ROOT, PREP), 'w', encoding='utf-8', newline='\n').write(io.open(__file__, encoding='utf-8').read())
except Exception as eSelf:
    print('prep: could not write itself into the tree: ' + str(eSelf))

FILES = ['index.html', 'package.json', cur, 'scripts/bundles.manifest', G, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)
