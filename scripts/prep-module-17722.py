#!/usr/bin/env python3
"""Round 17722 (w29, kit): the queue-cap guard holds Watch later to its own number after 17686."""
import base64
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '17722'
G = 'tests/round13805-the-queue-cuts-read-the-queue-cap.test.cjs'
PREP = 'scripts/prep-module-' + N + '.py'
GUARD_B64 = """
Ly8gUm91bmQgMTM4MDUgKHBsYXlsaXN0cyBsYW5lKTogdGhlIHF1ZXVlJ3MgY3V0cyBjdXQgYXQgdGhlIHF1ZXVlJ3MgbnVt
YmVyLCBhbmQgV2F0Y2ggbGF0ZXIncyBhdCBpdHMgb3duLgovLwovLyAxMzc5OSBjb252ZXJ0ZWQgdGhlIHR3ZWx2ZSBwbGF5
bGlzdCBjdXRzIGFuZCBsZWZ0IHRoZSBxdWV1ZSdzIGFsb25lLCBuYW1pbmcgdGhlbSBpbiBpdHMgZ3VhcmQuIFRoaXMgcm91
bmQgdGFrZXMgdGhlbTogbmluZQovLyBjdXRzIG9mIHRoZSBxdWV1ZSBhbmQgb25lIG9mIFdhdGNoIGxhdGVyLCBlYWNoIHJl
YWQgZnJvbSB0aGUgbGlzdCBpdCBjdXRzIHJhdGhlciB0aGFuIGZyb20gdGhlIG51bWJlciBiZXNpZGUgaXQuCmNvbnN0IGFz
c2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBzcmMgPSByZXF1aXJlKCcuL3BhZ2Utc291cmNl
LmNqcycpKCk7CgovLyBUaGUgY3V0cyBhcmUgY291bnRlZCwgbm90IHF1b3RlZC4gVGhpcyBndWFyZCBob2xkcyB0aGUgc2hh
cGUgLSBob3cgbWFueSBjdXRzIHJlYWQgZWFjaCBjYXAgLSBzbyBhIG1lcmdlIGhlbHBlciB0aGF0IGdyb3dzCi8vIGFuIGFy
Z3VtZW50IChsaWJNZXJnZUxpc3Q3NDcyIGdhaW5lZCBjbGVhcmVkU2luY2U3NDcyKCJxdWV1ZSIpKSBkb2VzIG5vdCB0dXJu
IGl0IHJlZCBmb3IgYSBjaGFuZ2UgdGhhdCBuZXZlciB0b3VjaGVkIGEgY2FwLgpmdW5jdGlvbiBjb3VudChyZSkgeyB2YXIg
bSA9IHNyYy5tYXRjaChyZSk7IHJldHVybiBtID8gbS5sZW5ndGggOiAwOyB9CgovLyBSb3VuZCAxNzcyMiAodzI5KTogdGhp
cyB3YXMgYSBoYXJkIG5pbmUsIGFuZCB0b2RheSdzIG1haW4gaGFzIGZpdmUgLSB0aGUgY3V0cyB3ZXJlIGNvbnNvbGlkYXRl
ZCBzaW5jZSwgYW5kIGEgY291bnQgdGhhdAovLyBwaW5zIHRvZGF5J3MgbnVtYmVyIHR1cm5zIHJlZCBmb3IgYSBjaGFuZ2Ug
dGhhdCBuZXZlciB0b3VjaGVkIGEgY2FwLiBBIGZsb29yIGlzIHdoYXQgdGhlIGNsYWltIG5lZWRzOiBldmVyeSBxdWV1ZSBj
dXQKLy8gdGhhdCBpcyB0aGVyZSByZWFkcyB0aGUgY2FwLgphc3NlcnQub2soY291bnQoL3NsaWNlXCgwLCBRVUVVRV9DQVBc
KS9nKSA+PSA1LCAndGhlIHF1ZXVlIGN1dHMgcmVhZCBRVUVVRV9DQVAsIGdvdCAnICsgY291bnQoL3NsaWNlXCgwLCBRVUVV
RV9DQVBcKS9nKSk7Ci8vIFJvdW5kIDE3NzIyICh3MjkpOiByb3VuZCAxNzY4NiBtYWRlIFdhdGNoIGxhdGVyIGtlZXAgZXZl
cnkgc2F2ZWQgcm93IGl0IHdhcyBnaXZlbiBhbmQgbmFtZSB0aGUgcm93cyBvdmVyIGl0cyBjYXAKLy8gaW5zdGVhZCBvZiBj
dXR0aW5nIHRoZW0sIHNvIHRoZSBzbGljZSB0aGlzIGxpbmUgbG9va2VkIGZvciBpcyBnb25lIG9uIHB1cnBvc2UuIFdoYXQg
dGhlIHJvdW5kIGlzIGFib3V0IGhhcyBub3QgbW92ZWQ6Ci8vIHRoZSBXYXRjaCBsYXRlciBwYXRoIHJlYWRzIGl0cyBPV04g
bnVtYmVyLCBuZXZlciB0aGUgcXVldWUncy4KYXNzZXJ0Lm9rKGNvdW50KC9vdmVyTDk0MjkgPSBNYXRoXC5tYXhcKDAsIGxL
ZXB0OTQyOVwubGVuZ3RoIC0gTEFURVJfQ0FQXCkvZykgPj0gMSB8fCBjb3VudCgvc2xpY2VcKDAsIExBVEVSX0NBUFwpL2cp
ID49IDEsCiAgJ3RoZSBXYXRjaCBsYXRlciBwYXRoIHJlYWRzIExBVEVSX0NBUCwgbm90IHRoZSBxdWV1ZSBudW1iZXInKTsK
YXNzZXJ0LmVxdWFsKGNvdW50KC9sS2VwdDk0MjlcLnNsaWNlXCgwLCBRVUVVRV9DQVBcKS9nKSwgMCwgJ2FuZCBXYXRjaCBs
YXRlciBpcyBuZXZlciBjdXQgYXQgdGhlIHF1ZXVlIG51bWJlcicpOwovLyBSb3VuZCBOTk5OICh3NSk6IHRoaXMgY291bnRl
ZCB0d2VsdmUgcGxheWxpc3QgY3V0cyBhbmQgbWFpbiBoYXMgZWxldmVuIC0gdGhlIGNlbnN1cyBpcyB0b2RheSdzLCBhbmQg
YSBmbG9vciBpcyB3aGF0IHRoZQovLyBjbGFpbSBuZWVkczogZXZlcnkgY3V0IHRoYXQgaXMgdGhlcmUgcmVhZHMgdGhlIGNh
cCwgYW5kIGEgY3V0IHRoYXQgZ29lcyBiYWNrIHRvIHR5cGluZyBpdHMgb3duIG51bWJlciBzdGlsbCBmYWxscyB1bmRlciBp
dC4KLy8gTWVhc3VyZWQgb24gbWFpbiBiZWZvcmUgdGhlIGNoYW5nZTogUVVFVUVfQ0FQIDksIExBVEVSX0NBUCAzLCBQTF9W
SURfQ0FQIDExLCBlYWNoIGRlY2xhcmVkIG9uY2UuCmFzc2VydC5vayhjb3VudCgvc2xpY2VcKDAsIFBMX1ZJRF9DQVBcKS9n
KSA+PSAxMSwgJ3RoZSBwbGF5bGlzdCBjdXRzIHJlYWQgUExfVklEX0NBUCwgZ290ICcgKyBjb3VudCgvc2xpY2VcKDAsIFBM
X1ZJRF9DQVBcKS9nKSk7CgovLyBFYWNoIGNhcCBpcyBkZWNsYXJlZCBvbmNlOiBhIGN1dCB0aGF0IGludmVudHMgaXRzIG93
biBudW1iZXIgaW5zdGVhZCBvZiByZWFkaW5nIHRoZSBjYXAgaXMgdGhlIGRlZmVjdCB0aGlzIHJvdW5kIHJlbW92ZWQuClsn
UVVFVUVfQ0FQJywgJ0xBVEVSX0NBUCcsICdQTF9WSURfQ0FQJ10uZm9yRWFjaChmdW5jdGlvbiAobmFtZSkgewogIGFzc2Vy
dC5lcXVhbChjb3VudChuZXcgUmVnRXhwKCcodmFyfGxldHxjb25zdCkgJyArIG5hbWUgKyAnID0gWzAtOV0rJywgJ2cnKSks
IDEsIG5hbWUgKyAnIGlzIGRlY2xhcmVkIG9uY2UnKTsKfSk7Cgpjb25zb2xlLmxvZygnUEFTUyAnICsgY291bnQoL3NsaWNl
XCgwLCBRVUVVRV9DQVBcKS9nKSArICcgcXVldWUgY3V0cyByZWFkIFFVRVVFX0NBUCwgV2F0Y2ggbGF0ZXIgcmVhZHMgTEFU
RVJfQ0FQLCAnICsKICBjb3VudCgvc2xpY2VcKDAsIFBMX1ZJRF9DQVBcKS9nKSArICcgcGxheWxpc3QgY3V0cyByZWFkIFBM
X1ZJRF9DQVAnKTsK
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
if "slice\\(0, LATER_CAP\\)/g) >= 1, 'the Watch later cut reads LATER_CAP" not in on_base:
    sys.exit('prep: the base guard is not the one this round repairs')
if 'overL9429 = Math' in on_base:
    sys.exit('prep: the base guard already accepts the over-count shape - nothing to do, do not land an empty round')
write(G, base64.b64decode(''.join(GUARD_B64.split())).decode('utf-8'))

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
