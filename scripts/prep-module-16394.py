#!/usr/bin/env python3
"""Round 16394 (w2, kit): the-empty-shelf-names-the-chip-it-means."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16394'
G = 'tests/round16394-the-empty-shelf-names-the-chip-it-means.browser.cjs'
PREP = 'scripts/prep-module-16394.py'
MARK = 'Tap Archive on a Watch later row'
HUNKS = [('the sentence and its two translations', '    "Nothing archived yet. Tap 📥 on a Watch later row to park a video here.": ["अभी कुछ संग्रहीत नहीं. किसी बाद में देखें पंक्ति पर 📥 दबाकर वीडियो यहां रखें.", "હજી કંઈ સંગ્રહિત નથી. પછી જુઓ પંક્તિ પર 📥 દબાવી વીડિયો અહીં મૂકો."]', '    "Nothing archived yet. Tap Archive on a Watch later row to park a video here.": ["अभी कुछ संग्रहीत नहीं. किसी बाद में देखें पंक्ति पर संग्रहित करें दबाकर वीडियो यहां रखें.", "હજી કંઈ સંગ્રહિત નથી. પછી જુઓ પંક્તિ પર સંગ્રહિત કરો દબાવી વીડિયો અહીં મૂકો."]'), ('the shelf asks for it by name', 'T("Nothing archived yet. Tap 📥 on a Watch later row to park a video here.")', 'T("Nothing archived yet. Tap Archive on a Watch later row to park a video here.")')]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gUm91bmQgdzI3IChsYW5lIHcyNywgbGlicmFyeSBhcmNoaXZlIHNoZWxmKTogdGhlIGVtcHR5IHNoZWxmIG5hbWVzIHRoZSBj
b250cm9sIGl0IG1lYW5zLgovLwovLyBNZWFzdXJlZCBvbiAyNDgwYTdlZDQgd2l0aCBvbmUgV2F0Y2ggbGF0ZXIgcm93IGFuZCBh
biBlbXB0eSBhcmNoaXZlLCB0aGUgc2hlbGYgb3BlbjoKLy8KLy8gICB0aGUgc2hlbGYgZHJldyAgICJOb3RoaW5nIGFyY2hpdmVk
IHlldC4gVGFwIG9uIGEgV2F0Y2ggbGF0ZXIgcm93IHRvIHBhcmsgYSB2aWRlbyBoZXJlLiIKLy8gICB0aGUgc291cmNlIHNheXMg
ICJOb3RoaW5nIGFyY2hpdmVkIHlldC4gVGFwIPCfk6Ugb24gYSBXYXRjaCBsYXRlciByb3cgdG8gcGFyayBhIHZpZGVvIGhlcmUu
IgovLyAgIHRoZSByb3cgc2hvd3MgICAgYW4gYXJjaGl2ZSBjaGlwIHRoYXQgaXMgYSBkcmF3biBnbHlwaCwgd2l0aCBubyB3b3Jk
cyBvZiBpdHMgb3duCi8vICAgICAgICAgICAgICAgICAgICAoYXJpYS1sYWJlbCAiQXJjaGl2ZSAtIGhpZGUgZnJvbSBXYXRjaCBs
YXRlciwga2VlcCBpdCBzYXZlZDogTGF0ZXIgemVicmEiKQovLwovLyBUaGUgZW1vamkgZG9lcyBub3Qgc3Vydml2ZSBpbnRvIHRo
ZSBkcmF3biB0ZXh0LCBzbyB0aGUgc2VudGVuY2UgdG9sZCB0aGUgcGVyc29uIHRvIHRhcCBub3RoaW5nIGluIHBhcnRpY3VsYXIg
b24gYSByb3cKLy8gd2hvc2UgY29udHJvbCBjYXJyaWVzIG5vIHZpc2libGUgd29yZHMuIFRoZSBndWFyZCBob2xkcyB0aGUgc2Vu
dGVuY2UgdG8gdGhlIGNvbnRyb2wncyBvd24gbmFtZSwgYW5kIGNoZWNrcyB0aGF0IGEKLy8gY29udHJvbCBieSB0aGF0IG5hbWUg
aXMgb24gdGhlIHJvdyBiZXNpZGUgaXQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpyZXF1
aXJlKCcuL3JvdW5kNTM4LWhhcm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgY29uc3QgdmlkID0gKHByZSwg
aSkgPT4gKHByZSArIGkudG9TdHJpbmcoMzYpICsgJ2FiY2RlZmdoaWprbG1ub3AnKS5zbGljZSgwLCAxMSk7CiAgY29uc3QgbGli
ID0geyBxdWV1ZTogW10sIGZhdnM6IFt7IGlkOiB2aWQoJ2YnLCAxKSwgdGl0bGU6ICdGYXYgbWFuZ28nLCBkdXI6IDYwMCB9XSwg
bGF0ZXI6IFt7IGlkOiB2aWQoJ2wnLCAxKSwgdGl0bGU6ICdMYXRlciB6ZWJyYScsIGR1cjogNjAwLCB0czogRGF0ZS5ub3coKSB9
XSwgaGlzdDogW10sIHBsYXlsaXN0czogW10gfTsKICBhd2FpdCBwLmV2YWx1YXRlKCh7IGxpYiB9KSA9PiB7CiAgICBsb2NhbFN0
b3JhZ2UuY2xlYXIoKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgIGxvY2FsU3RvcmFn
ZS5zZXRJdGVtKCd2cC1sYW5nLW9mZmVyLnYxJywgJzEnKTsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScs
IEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICAg
IGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkobGliKSk7CiAgfSwgeyBsaWIgfSk7
CiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IHAud2FpdEZvckZ1bmN0aW9uKCgpID0+IHdpbmRvdy5fX3ZwTWFpbk9rMzI1LCBudWxs
LCB7IHRpbWVvdXQ6IDEyMDAwMCB9KTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDkwMCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgo
KSA9PiB7IHRyeSB7IHdpbmRvdy52cEV4cGFuZFNlY3Rpb24oJ2xpYnJhcnknKTsgfSBjYXRjaCAoZSkge30gfSk7CiAgYXdhaXQg
cC53YWl0Rm9yVGltZW91dCg1MDApOwoKICAvLyBBOiB0aGUgcm93IGNhcnJpZXMgdGhlIGNvbnRyb2wgdGhlIHNlbnRlbmNlIHdp
bGwgbmFtZS4KICBjb25zdCByb3cgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGRyYXduID0gKGVsKSA9PiB7
IGNvbnN0IHIgPSBlbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTsgcmV0dXJuIHIud2lkdGggPiAwICYmIHIuaGVpZ2h0ID4gMDsg
fTsKICAgIGNvbnN0IGxpID0gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjbGF0ZXJMaXN0IGxpLmxpYi1p
dGVtJykpLmZpbHRlcihkcmF3bilbMF07CiAgICBpZiAoIWxpKSByZXR1cm4geyBmb3VuZDogZmFsc2UgfTsKICAgIGNvbnN0IGIg
PSBBcnJheS5mcm9tKGxpLnF1ZXJ5U2VsZWN0b3JBbGwoJ2J1dHRvbicpKS5maW5kKCh4KSA9PiAvXkFyY2hpdmVcYi9pLnRlc3Qo
eC5nZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnKSB8fCAnJykpOwogICAgcmV0dXJuIHsgZm91bmQ6ICEhYiwgYXJpYTogYiA/IGIu
Z2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJykgOiAnJywgd29yZHM6IGIgPyAoYi50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpIDog
JycgfTsKICB9KTsKICBjb25zb2xlLmxvZygnQSB0aGUgcm93OiAnICsgSlNPTi5zdHJpbmdpZnkocm93KSk7CiAgYXNzZXJ0LmVx
dWFsKHJvdy5mb3VuZCwgdHJ1ZSwgJ2EgV2F0Y2ggbGF0ZXIgcm93IGNhcnJpZXMgYW4gQXJjaGl2ZSBjb250cm9sOiAnICsgSlNP
Ti5zdHJpbmdpZnkocm93KSk7CiAgYXNzZXJ0LmVxdWFsKHJvdy53b3JkcywgJycsICdhbmQgaXQgaGFzIG5vIHZpc2libGUgd29y
ZHMgb2YgaXRzIG93bjogJyArIEpTT04uc3RyaW5naWZ5KHJvdy53b3JkcykpOwoKICAvLyBCOiB0aGUgZW1wdHkgc2hlbGYgbmFt
ZXMgdGhhdCBjb250cm9sLCBpbiB3b3JkcywgYW5kIGNhcnJpZXMgbm8gZ2x5cGggdGhhdCBjYW5ub3QgYmUgZHJhd24uCiAgY29u
c3Qgb3BlbiA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgYiA9IEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlT
ZWxlY3RvckFsbCgnW2FyaWEtbGFiZWxdJykpLmZpbmQoKGUpID0+IC9hcmNoaXZlZCBzaGVsZi9pLnRlc3QoZS5nZXRBdHRyaWJ1
dGUoJ2FyaWEtbGFiZWwnKSB8fCAnJykpOwogICAgaWYgKGIpIHsgYi5jbGljaygpOyByZXR1cm4gdHJ1ZTsgfQogICAgcmV0dXJu
IGZhbHNlOwogIH0pOwogIGFzc2VydC5lcXVhbChvcGVuLCB0cnVlLCAndGhlIHNoZWxmIGhhcyBhIGNvbnRyb2wgdGhhdCBvcGVu
cyBpdCcpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoOTAwKTsKICBjb25zdCBzaGVsZiA9IGF3YWl0IHAuZXZhbHVhdGUoKCkg
PT4gewogICAgY29uc3QgZHJhd24gPSAoZWwpID0+IHsgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpOyByZXR1
cm4gci53aWR0aCA+IDAgJiYgci5oZWlnaHQgPiAwOyB9OwogICAgY29uc3QgdWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgn
YXJjaExpc3QzODgnKTsKICAgIGNvbnN0IHR4dCA9IHVsID8gKHVsLmlubmVyVGV4dCB8fCB1bC50ZXh0Q29udGVudCB8fCAnJyku
cmVwbGFjZSgvXHMrL2csICcgJykudHJpbSgpIDogJyc7CiAgICByZXR1cm4geyB0eHQsIG9wZW46IHVsID8gIXVsLmhpZGRlbiA6
IGZhbHNlLCBnbHlwaHM6ICh0eHQubWF0Y2goL1tcdXsxRjAwMH0tXHV7MUZBRkZ9XHV7MjYwMH0tXHV7MjdCRn1dL2d1KSB8fCBb
XSkuc2xpY2UoMCwgNCkgfTsKICB9KTsKICBjb25zb2xlLmxvZygnQiB0aGUgc2hlbGY6ICcgKyBKU09OLnN0cmluZ2lmeShzaGVs
ZikpOwogIGFzc2VydC5lcXVhbChzaGVsZi5vcGVuLCB0cnVlLCAndGhlIHNoZWxmIGlzIG9wZW46ICcgKyBKU09OLnN0cmluZ2lm
eShzaGVsZi5vcGVuKSk7CiAgYXNzZXJ0LmVxdWFsKHNoZWxmLmdseXBocy5sZW5ndGgsIDAsICd0aGUgc2VudGVuY2UgY2Fycmll
cyBubyBnbHlwaCBpdCBjYW5ub3QgZHJhdzogJyArIEpTT04uc3RyaW5naWZ5KHNoZWxmLmdseXBocykpOwogIGFzc2VydC5tYXRj
aChzaGVsZi50eHQsIC9BcmNoaXZlLywgJ3RoZSBzZW50ZW5jZSBuYW1lcyB0aGUgY29udHJvbCB0aGUgcm93IGNhcnJpZXM6ICcg
KyBKU09OLnN0cmluZ2lmeShzaGVsZi50eHQpKTsKICBhc3NlcnQuZXF1YWwoL1xiVGFwIG9uIGFcYi8udGVzdChzaGVsZi50eHQp
LCBmYWxzZSwKICAgICdhbmQgZG9lcyBub3QgdGVsbCB0aGUgcGVyc29uIHRvIHRhcCBub3RoaW5nIGluIHBhcnRpY3VsYXI6ICcg
KyBKU09OLnN0cmluZ2lmeShzaGVsZi50eHQpKTsKfSk7Cg==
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
    print('prep: the-empty-shelf-names-the-chip-it-means (%s -> %s)' % (base1, cur))

write(G, base64.b64decode(''.join(GUARD_B64.split())).decode())

# the prep is run from outside the tree, so it writes itself in for the commit
try:
    _self = os.path.abspath(__file__)
    _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as _e:
    print('prep: could not write itself into the tree: ' + str(_e))

FILES = ['index.html', 'package.json', cur, 'scripts/bundles.manifest', G, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)
