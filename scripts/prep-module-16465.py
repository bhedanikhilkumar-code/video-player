#!/usr/bin/env python3
"""Round 16465 (w2, kit): dedupe-keeps-a-prototype-key-id."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16465'
G = 'tests/round16465-dedupe-keeps-a-prototype-key-id.test.cjs'
PREP = 'scripts/prep-module-16465.py'
MARK = 'Round 16465'
HUNKS = [('dedupe seen map', 'var seen = {}, snap = pl.items.slice(), keep = [];', '/* Round ROUNDNNN (w2): this seen-map was a plain object, so a video whose id is an Object.prototype key counted as\n       already seen - "constructor" is 11 characters, a legal video id. Measured at 390x844: a playlist holding exactly two\n       different videos, "constructor" and "abcdefghijk", lost the first and said "Duplicates removed: 1" on a list with no\n       duplicate. A map with no prototype only ever holds ids this loop put there. */\n        var seen = Object.create(null), snap = pl.items.slice(), keep = [];'), ('libToPlaylist seen map', 'var seenPlN = {}, items = [];', '/* Round ROUNDNNN (w2): same plain-object map, so the same id was read as already saved and a video the person picked was\n       left out of the playlist they asked for. */\n    var seenPlN = Object.create(null), items = [];')]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAxMCBzIC0gaXQgcmVhZHMgdGhlIHBhZ2UncyBidW5kbGUgYXMgdGV4dCBhbmQgbmVlZHMgbm8gYnJv
d3Nlci4KLy8gUnVuOiBub2RlIHRlc3RzL3JvdW5kTlVNLWRlZHVwZS1rZWVwcy1hLXByb3RvdHlwZS1rZXktaWQuYnJvd3Nlci5j
anMKLy8gUm91bmQgTlVNICh3Mik6IGEgcGxheWxpc3QncyBkZWR1cGUga2VwdCBpdHMgc2Vlbi1pZHMgaW4gYSBwbGFpbiBvYmpl
Y3QsIHNvIGEgdmlkZW8gd2hvc2UgaWQgaXMgYW4gT2JqZWN0LnByb3RvdHlwZSBrZXkKLy8gKCJjb25zdHJ1Y3RvciIgaXMgMTEg
Y2hhcmFjdGVycywgYSBsZWdhbCB2aWRlbyBpZCkgY291bnRlZCBhcyBhbHJlYWR5IHNlZW4uIE1lYXN1cmVkIGF0IDM5MHg4NDQg
b24gdGhlIGJhc2U6IGEgcGxheWxpc3QKLy8gaG9sZGluZyBleGFjdGx5IHR3byBkaWZmZXJlbnQgdmlkZW9zLCAiY29uc3RydWN0
b3IiIGFuZCAiYWJjZGVmZ2hpamsiLCBsb3N0IHRoZSBmaXJzdCBhbmQgc2FpZCAiRHVwbGljYXRlcyByZW1vdmVkOiAxIiBvbgov
LyBhIGxpc3QgdGhhdCBoYWQgbm8gZHVwbGljYXRlOyB0aGUgc2FtZSBtYXAgc2hhcGUgaW4gbGliVG9QbGF5bGlzdCBkcm9wcGVk
IHRoYXQgdmlkZW8gZnJvbSB0aGUgcGxheWxpc3QgaXQgd2FzIHNhdmluZy4KLy8gVGhpcyBndWFyZCByZWFkcyB0aGUgdHdvIG1h
cHMgb3V0IG9mIHRoZSBwYWdlJ3Mgb3duIGJ1bmRsZTogb24gdGhlIGJhc2UgYm90aCBhcmUgcGxhaW4gb2JqZWN0cywgYWZ0ZXIg
dGhlIGZpeCBib3RoIGFyZQovLyBjcmVhdGVkIHdpdGggbm8gcHJvdG90eXBlLCBzbyBhIGtleSB0aGUgbG9vcCBuZXZlciB3cm90
ZSBjYW4gbmV2ZXIgcmVhZCBhcyBhbHJlYWR5IHNlZW4uCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmlj
dCcpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3QgcGF0aCA9IHJlcXVpcmUoJ25vZGU6cGF0aCcpOwoKY29u
c3Qgcm9vdCA9IHBhdGguam9pbihfX2Rpcm5hbWUsICcuLicpOwpjb25zdCBwYWdlID0gZnMucmVhZEZpbGVTeW5jKHBhdGguam9p
bihyb290LCAnaW5kZXguaHRtbCcpLCAndXRmOCcpOwpjb25zdCBuYW1lZCA9IHBhZ2UubWF0Y2goL2FwcC0xXC5bMC05YS1mXXsx
MH1cLmpzLyk7CmFzc2VydC5vayhuYW1lZCwgJ3RoZSBwYWdlIG5hbWVzIGl0cyBhcHAtMSBidW5kbGUnKTsKY29uc3QgYnVuZGxl
ID0gZnMucmVhZEZpbGVTeW5jKHBhdGguam9pbihyb290LCBuYW1lZFswXSksICd1dGY4Jyk7Cgpjb25zdCBkZWR1cGUgPSBidW5k
bGUubWF0Y2goL3ZhciBzZWVuID0gKFteLF0rKSwgc25hcCA9IHBsXC5pdGVtc1wuc2xpY2VcKFwpLCBrZWVwID0gXFtcXTsvKTsK
Y29uc3Qgc2F2ZXIgPSBidW5kbGUubWF0Y2goL3ZhciBzZWVuUGxOID0gKFteLF0rKSwgaXRlbXMgPSBcW1xdOy8pOwphc3NlcnQu
b2soZGVkdXBlLCAndGhlIHBsYXlsaXN0IGRlZHVwZSBzdGlsbCBrZWVwcyBhIHNlZW4tbWFwLCBzbyB0aGlzIGd1YXJkIGlzIGxv
b2tpbmcgYXQgdGhlIHJpZ2h0IGNvZGUnKTsKYXNzZXJ0Lm9rKHNhdmVyLCAnQWRkIHRvIHBsYXlsaXN0IHN0aWxsIGtlZXBzIGEg
c2Vlbi1tYXAsIHNvIHRoaXMgZ3VhcmQgaXMgbG9va2luZyBhdCB0aGUgcmlnaHQgY29kZScpOwphc3NlcnQubWF0Y2goZGVkdXBl
WzFdLCAvT2JqZWN0XC5jcmVhdGVcKG51bGxcKS8sICd0aGUgZGVkdXBlIHNlZW4tbWFwIGhhcyBubyBwcm90b3R5cGUsIGdvdCAn
ICsgSlNPTi5zdHJpbmdpZnkoZGVkdXBlWzFdKSk7CmFzc2VydC5tYXRjaChzYXZlclsxXSwgL09iamVjdFwuY3JlYXRlXChudWxs
XCkvLCAnQWRkIHRvIHBsYXlsaXN0IHNlZW4tbWFwIGhhcyBubyBwcm90b3R5cGUsIGdvdCAnICsgSlNPTi5zdHJpbmdpZnkoc2F2
ZXJbMV0pKTsKY29uc29sZS5sb2coJ1BBU1MgYm90aCBwbGF5bGlzdCBzZWVuLW1hcHMgYXJlIHByb3RvdHlwZS1mcmVlLCBzbyBh
biBpZCBsaWtlICJjb25zdHJ1Y3RvciIgaXMgbm90IHJlYWQgYXMgYWxyZWFkeSBzZWVuJyk7Cg==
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
    print('prep: dedupe-keeps-a-prototype-key-id (%s -> %s)' % (base1, cur))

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
