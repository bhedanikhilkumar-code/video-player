#!/usr/bin/env python3
"""Round 17572 (w29, kit): round16418 holds the reset sentence to the control that opens it."""
import base64
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '17572'
G = 'tests/round16418-the-reset-sentence-no-control-uses-is-gone.test.cjs'
PREP = 'scripts/prep-module-' + N + '.py'
GUARD_B64 = """
Ly8gUm91bmQgMTY0MTggKHcyKTogdHdvIHNlbnRlbmNlcyBwcm9taXNlZCBhIHNldHRpbmdzIHJlc2V0IHRoYXQgbm8gY29u
dHJvbCBvbiB0aGUgcGFnZSBjYW4gbWFrZS4KLy8gUm91bmQgMTc1NzIgKHcyOSk6IHRoZSBwcmVtaXNlIGNoYW5nZWQgLSBy
b3VuZCAxNjczMyBnYXZlIHRoZSByZXNldCBhIGNvbnRyb2wgKCNyZXNldEFsbEJ0bikgYW5kIGEgdGFibGUgcm93IGZvciBp
dHMKLy8gY29uZmlybSwgc28gdGhlIHNlbnRlbmNlIGlzIGxpdmUgbm93IGFuZCBmb3JiaWRkaW5nIGl0IGV2ZXJ5d2hlcmUg
d2FzIHRoZSBndWFyZCBseWluZyBhYm91dCB0aGUgYXBwLiBXaGF0IGl0IGhvbGRzCi8vIGluc3RlYWQ6IHRoZSBzZW50ZW5j
ZSBpcyBjYXJyaWVkIG9ubHkgYXMgdGhlIGNvbmZpcm0gYSBjb250cm9sIG9wZW5zLCBhbmQgaW4gdGhlIGJ1bmRsZSBvbmx5
IGFzIHRoZSByb3cgdGhhdAovLyB0cmFuc2xhdGVzIGl0IC0gZGVhZCB0ZXh0IHRoYXQgcHJvbWlzZXMgYSBmZWF0dXJlIGlz
IHN0aWxsIHdoYXQgdGhpcyByb3VuZCBpcyBhYm91dC4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3Ry
aWN0Jyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7
CmNvbnN0IHJvb3QgPSBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKTsKY29uc3QgU0FJRCA9ICdSZXNldCBhbGwgc2V0dGlu
Z3MgdG8gdGhlaXIgZGVmYXVsdHMnOwpjb25zdCBidW5kbGVzID0gZnMucmVhZGRpclN5bmMocm9vdCkuZmlsdGVyKChmKSA9
PiAvXmFwcC1bMC05XStcLlswLTlhLWZdezEwfVwuanMkLy50ZXN0KGYpKTsKYXNzZXJ0Lm9rKGJ1bmRsZXMubGVuZ3RoID49
IDEsICd0aGUgcGFnZSBzaGlwcyBhdCBsZWFzdCBvbmUgYnVuZGxlLCB0aGUgdHJlZSBjYXJyaWVzICcgKyBidW5kbGVzLmxl
bmd0aCk7CmNvbnN0IHBhZ2UgPSBmcy5yZWFkRmlsZVN5bmMocGF0aC5qb2luKHJvb3QsICdpbmRleC5odG1sJyksICd1dGY4
Jyk7CmNvbnN0IHNhaWQgPSBwYWdlLnNwbGl0KFNBSUQpLmxlbmd0aCAtIDE7CmNvbnN0IGFza3MgPSBwYWdlLnNwbGl0KCd2
cENvbmZpcm0oVCgiJyArIFNBSUQgKyAnPycpLmxlbmd0aCAtIDE7CmFzc2VydC5vayhhc2tzID49IDEsICd0aGUgcmVzZXQg
Y29uZmlybSBpcyBhIHNlbnRlbmNlIGEgY29udHJvbCBvcGVuczogdnBDb25maXJtKFQoIicgKyBTQUlEICsgJz8iKSBpcyBu
b3QgaW4gdGhlIHBhZ2UnKTsKYXNzZXJ0LmVxdWFsKHNhaWQsIGFza3MsICd0aGUgc2VudGVuY2UgaXMgY2FycmllZCBvbmx5
IGFzIHRoZSBjb25maXJtIGEgY29udHJvbCBvcGVucyAtIHRoZSBwYWdlIGNhcnJpZXMgaXQgJyArIHNhaWQKICArICcgdGlt
ZShzKSBhbmQgb3BlbnMgaXQgJyArIGFza3MgKyAnIHRpbWUocyksIHNvICcgKyAoc2FpZCAtIGFza3MpICsgJyBvZiB0aGVt
IHByb21pc2UgYSByZXNldCBub3RoaW5nIGNhbiBtYWtlJyk7CmFzc2VydC5vayhwYWdlLmluZGV4T2YoJ2dldEVsZW1lbnRC
eUlkKCJyZXNldEFsbEJ0biIpJykgPj0gMCwKICAndGhlIGNvbnRyb2wgdGhhdCBvcGVucyB0aGUgY29uZmlybSBpcyBvbiB0
aGUgcGFnZTogbm8gZ2V0RWxlbWVudEJ5SWQoInJlc2V0QWxsQnRuIiknKTsKYXNzZXJ0Lm9rKHBhZ2UuaW5kZXhPZignaWQ9
InJlc2V0QWxsQnRuIicpID49IDAsICdhbmQgdGhlIGJ1dHRvbiBpdCBuYW1lcyBpcyBpbiB0aGUgbWFya3VwOiBubyBpZD0i
cmVzZXRBbGxCdG4iJyk7CmNvbnN0IGFwcDEgPSBidW5kbGVzLmZpbHRlcigoZikgPT4gZi5pbmRleE9mKCdhcHAtMS4nKSA9
PT0gMCk7CmFzc2VydC5lcXVhbChhcHAxLmxlbmd0aCwgMSwgJ3RoZSB0cmVlIGNhcnJpZXMgZXhhY3RseSBvbmUgYXBwLTEg
YnVuZGxlLCBpdCBjYXJyaWVzICcgKyBhcHAxLmxlbmd0aCk7CmNvbnN0IG9uZSA9IGZzLnJlYWRGaWxlU3luYyhwYXRoLmpv
aW4ocm9vdCwgYXBwMVswXSksICd1dGY4Jyk7CmNvbnN0IHJvd3MgPSBvbmUuc3BsaXQoU0FJRCkubGVuZ3RoIC0gMTsKY29u
c3QgdGFibGUgPSAob25lLm1hdGNoKC8iUmVzZXQgYWxsIHNldHRpbmdzIHRvIHRoZWlyIGRlZmF1bHRzXD9bXiJdKiI6XHMq
XFsvZykgfHwgW10pLmxlbmd0aDsKYXNzZXJ0LmVxdWFsKHJvd3MsIHRhYmxlLCAndGhlIGJ1bmRsZSBjYXJyaWVzIHRoZSBz
ZW50ZW5jZSBvbmx5IGFzIHRoZSB0YWJsZSByb3cgdGhhdCB0cmFuc2xhdGVzIGl0OiAnICsgcm93cwogICsgJyBvY2N1cnJl
bmNlKHMpLCAnICsgdGFibGUgKyAnIHJvdyhzKSAtIGFueXRoaW5nIGVsc2UgaXMgYSBzZW50ZW5jZSB3aXRoIG5vIGNhbGxl
cicpOwphc3NlcnQub2sob25lLmluZGV4T2YoJ1JlbW92ZSBvbGRlciB0aGFuOicpID49IDAsICd0aGUgbWVzc2FnZSB0YWJs
ZSBpcyBzdGlsbCB0aGVyZSAtICJSZW1vdmUgb2xkZXIgdGhhbjoiIGlzIGEgbGl2ZSBzdHJpbmcgaW4gaXQnKTsKYXNzZXJ0
Lm9rKG9uZS5pbmRleE9mKCdDbGVhciB0aGlzIGRheScpID49IDAsICdhbmQgc28gaXMgIkNsZWFyIHRoaXMgZGF5IicpOwpj
b25zb2xlLmxvZygnUEFTUyB0aGUgcmVzZXQgc2VudGVuY2UgaXMgY2FycmllZCBvbmx5IGFzIHRoZSBjb25maXJtIGEgY29u
dHJvbCBvcGVucyBhbmQgdGhlIHJvdyB0aGF0IHRyYW5zbGF0ZXMgaXQsIGFuZCB0aGUgbGl2ZSBzdHJpbmdzIGJlc2lkZSBp
dCBhcmUgc3RpbGwgdGhlcmUnKTsK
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
on_base = run(['git', 'show', base + ':' + G])
if 'no bundle carries the reset sentence no control uses' not in on_base:
    sys.exit('prep: the base guard is not the one this round repairs')
if 'the reset confirm is a sentence a control opens' in on_base:
    sys.exit('prep: the base guard already holds the sentence to its caller - nothing to do, do not land an empty round')
write(G, base64.b64decode(''.join(GUARD_B64.split())).decode('utf-8'))

# the prep is run from outside the tree, so it writes itself in for the commit
try:
    _self = os.path.abspath(__file__)
    _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as _e:
    print('prep: could not write itself into the tree: ' + str(_e))

FILES = [G, PREP]
module = '/tmp/patch-module-' + N + '.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('patch ' + module)
