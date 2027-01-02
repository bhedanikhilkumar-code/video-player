#!/usr/bin/env python3
"""Round 17634 (w29, kit): the landed-version guard names its probe files and asks the fixture for the version."""
import base64
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '17634'
G = 'tests/round14987-the-landed-line-carries-the-merge-version.test.cjs'
PREP = 'scripts/prep-module-' + N + '.py'
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAxMjAgcwovLyBSb3VuZCB3MTMsIGZyb20gbWFpbiBhbmQgdG9kYXkncyBhdWRpdDogdGhlIExB
TkRFRCBsaW5lIGNhcnJpZXMgdGhlIHZlcnNpb24gdGhlIE1FUkdFIGNhcnJpZXMsIG5vdCB0aGUgcm91bmQncyBjbGFpbS4K
Ly8KLy8gMTQ5NjEncyBsaW5lIHNhaWQgdjEyMy4yIHdoaWxlIGl0cyBtZXJnZSBjYXJyaWVkIDEyMy41LjAsIGFuZCAxNDk3
MidzIHNhaWQgdjEyNC40IHdoaWxlIGl0cyBtZXJnZSBjYXJyaWVkIDEyNC4yLjAuIEEgbGFuZQovLyBjb3BpZXMgdGhhdCBs
aW5lIGludG8gaXRzIHJlcG9ydCwgc28gdGhlIGNsYWltIGJlY2FtZSB0aGUgcmVjb3JkIGFuZCB0aGUgYXVkaXQgZm91bmQg
aXQgaG91cnMgbGF0ZXIuIFRoZSBndWFyZCBsYW5kcyBhIHJvdW5kCi8vIGFuZCBhc2tzIHdoYXQgdGhlIGxpbmUgc2F5czog
dmVyc2lvbj0sIGFuZCB0aGUgbnVtYmVyIHRoZSBtZXJnZSBjYXJyaWVzLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2Rl
OmFzc2VydC9zdHJpY3QnKTsKY29uc3QgZnMgPSByZXF1aXJlKCdub2RlOmZzJyk7CmNvbnN0IG9zID0gcmVxdWlyZSgnbm9k
ZTpvcycpOwpjb25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7CmNvbnN0IHsgZml4dHVyZVJlcG8gfSA9IHJlcXVp
cmUoJy4vZml4dHVyZS1yZXBvLmNqcycpOwoKY29uc3QgZGlyID0gZnMubWtkdGVtcFN5bmMocGF0aC5qb2luKG9zLnRtcGRp
cigpLCAnci1sYW5kZWR2ZXJzaW9uLScpKTsKY29uc3QgZnggPSBmaXh0dXJlUmVwbygpOwp0cnkgewogIGNvbnN0IG1zZyA9
IHBhdGguam9pbihkaXIsICdtLnR4dCcpLCB0aXRsZSA9IHBhdGguam9pbihkaXIsICd0LnR4dCcpLCBib2R5ID0gcGF0aC5q
b2luKGRpciwgJ2IudHh0Jyk7CiAgY29uc3QgZ2F0ZSA9IHBhdGguam9pbihkaXIsICdnYXRlLnNoJyk7CiAgZnMud3JpdGVG
aWxlU3luYyhtc2csICdSb3VuZCA5OTU3NiAodzEzKTogdGhlIGxhbmRlZCBsaW5lIGNhcnJpZXMgdGhlIG1lcmdlIHZlcnNp
b25cbicpOwogIGZzLndyaXRlRmlsZVN5bmModGl0bGUsICdSb3VuZCA5OTU3NiAodzEzKTogdGhlIGxhbmRlZCBsaW5lIGNh
cnJpZXMgdGhlIG1lcmdlIHZlcnNpb25cbicpOwogIGZzLndyaXRlRmlsZVN5bmMoYm9keSwgJ3Byb2JlXG4nKTsKICBmcy53
cml0ZUZpbGVTeW5jKGdhdGUsICcjIS9iaW4vc2hcbnByaW50ZiAicHJlcHVuY2g6IE9LIHN0dWJcXG5wcmVwdXNoLWNoZWNr
OiBPSyBzdHViIGdhdGVcXG4iXG5leGl0IDBcbicpOwogIGZzLmNobW9kU3luYyhnYXRlLCAwbzc1NSk7CiAgZnMud3JpdGVG
aWxlU3luYyhwYXRoLmpvaW4oZnguZGlyLCAnYXNzZXRzJywgJ3Byb2JlLWxhbmRlZC5qcycpLCAnd2luZG93LkxBTkRFRF9W
RVJTSU9OID0gMDtcbicpOwogIGZzLndyaXRlRmlsZVN5bmMocGF0aC5qb2luKGZ4LmRpciwgJ3Rlc3RzJywgJ3Byb2JlLWxh
bmRlZC50ZXN0LmNqcycpLCAnY29uc29sZS5sb2coInByb2JlIG9rIik7XG4nKTsKICBjb25zdCBtb2QgPSBwYXRoLmpvaW4o
ZGlyLCAnbW9kLnB5JyksIHByZXAgPSBwYXRoLmpvaW4oZGlyLCAncHJlcC5zaCcpOwogIGZzLndyaXRlRmlsZVN5bmMocHJl
cCwgWycjIS9iaW4vc2gnLCAnc2V0IC1lJywKICAgICdCQVNFPSIke1ZQX0JBU0U6LSQoZ2l0IHJldi1wYXJzZSBIRUFEKX0i
JywgJ2dpdCByZXNldCAtLWhhcmQgLXEgIiRCQVNFIicsCiAgICAncHJpbnRmICJ3aW5kb3cuTEFOREVEX1ZFUlNJT04gPSAx
O1xcbiIgPiBhc3NldHMvenE3Y2Fycnl2ZXJzaW9uLmpzJywKICAgICdwcmludGYgImNvbnNvbGUubG9nKDEpO1xcbiIgPiB0
ZXN0cy96cTdjYXJyeXZlcnNpb24uY2pzJywKICAgICdweXRob24zIHNjcmlwdHMvbWtwYXRjaC5weSAnICsgbW9kICsgJyAi
JEJBU0UiIGFzc2V0cy96cTdjYXJyeXZlcnNpb24uanMgdGVzdHMvenE3Y2Fycnl2ZXJzaW9uLmNqcycsCiAgICAncHJpbnRm
ICJiYXNlICVzXFxuIiAiJEJBU0UiJywKICAgICdwcmludGYgImZpbGVzIGFzc2V0cy96cTdjYXJyeXZlcnNpb24uanNcXG4i
JywKICAgICdwcmludGYgImZpbGVzIHRlc3RzL3pxN2NhcnJ5dmVyc2lvbi5janNcXG4iJywKICAgICdwcmludGYgInBhdGNo
ICVzXFxuIiAnICsgbW9kLCAnJ10uam9pbignXG4nKSk7CiAgZnMuY2htb2RTeW5jKHByZXAsIDBvNzU1KTsKICBjb25zdCBv
dXQgPSBmeC5ydW4oWyctLWJyYW5jaCcsICd3MTMvOTk1NzYtbGFuZGVkJywgJy0tYmFzZScsIGZ4LmhlYWQsICctLWxhbmUn
LCAndzEzJywKICAgICctLW1lc3NhZ2UtZmlsZScsIG1zZywgJy0tdGl0bGUtZmlsZScsIHRpdGxlLCAnLS1ib2R5LWZpbGUn
LCBib2R5LAogICAgJy0tZmlsZXMnLCAnYXNzZXRzL3pxN2NhcnJ5dmVyc2lvbi5qcycsICd0ZXN0cy96cTdjYXJyeXZlcnNp
b24uY2pzJywgJy0tcHJlcCcsICdzaCAnICsgcHJlcCwKICAgICctLXRlc3QnLCAndGVzdHMvenE3Y2Fycnl2ZXJzaW9uLmNq
cycsICctLWd1YXJkcy1zdWJzZXQnXSwKICAgIHsgZW52OiB7IC4uLmZ4LmVudiwgVlBfR0FURV9DTUQ6IGdhdGUsIFZQX0dV
QVJEU19QRVJfUk9VTkQ6ICcxJywgVlBfQlJPV1NFUl9TQU1QTEU6ICcwJyB9LCB0aW1lb3V0OiAxMTAwMDAgfSk7CiAgY29u
c3Qgc2FpZCA9IFN0cmluZyhvdXQuc3Rkb3V0IHx8ICcnKSArIFN0cmluZyhvdXQuc3RkZXJyIHx8ICcnKTsKICBmcy53cml0
ZUZpbGVTeW5jKHBhdGguam9pbihvcy50bXBkaXIoKSwgJ3ItbGFuZGVkdmVyc2lvbi1zYWlkLnR4dCcpLCBzYWlkKTsKICBj
b25zdCBtID0gL0xBTkRFRCBjb21taXQ9KFxTKykgbWVyZ2U9KFxTKykgdmVyc2lvbj0oXFMrKS8uZXhlYyhzYWlkKTsKICBh
c3NlcnQub2sobSwgJ3RoZSBMQU5ERUQgbGluZSBhIGxhbmUgY29waWVzIG11c3QgY2FycnkgdGhlIHZlcnNpb24gdGhlIG1l
cmdlIGNhcnJpZXM6ICcgKyBzYWlkLnNsaWNlKC0xMjAwKSk7CiAgLy8gUm91bmQgMTc2MjggKHcyOSk6IHRoZSBmaXh0dXJl
IHJlYWRzIGl0cyBwYWNrYWdlLmpzb24gYW5kIGhhbmRzIHRoZSBsYW5kaW5nIHRoZSB2ZXJzaW9uIHRoZSBtZXJnZSB3aWxs
IGNhcnJ5CiAgLy8gKHJvdW5kIDE2NDUxKSwgc28gNDQuNS4wIHN0b3BwZWQgYmVpbmcgdGhlIG51bWJlciB0aGlzIHN0YW5k
LWluIGFuc3dlcnMuIFRoZSBndWFyZCBhc2tzIHRoZSBmaXh0dXJlIHdoYXQgaXQgaGFuZGVkCiAgLy8gb3ZlciBpbnN0ZWFk
IG9mIG5hbWluZyBhIHZlcnNpb24gdGhhdCBtb3ZlcyB3aXRoIHRoZSByZXBvLgogIGNvbnN0IHdhbnQgPSBTdHJpbmcoZngu
ZW52LlZQX0xBTkRfQVBJX1NUVUJfTUVSR0VfVkVSU0lPTiB8fCAnJyk7CiAgYXNzZXJ0Lm9rKHdhbnQsICd0aGUgZml4dHVy
ZSBoYW5kcyB0aGUgbGFuZGluZyB0aGUgbWVyZ2UgdmVyc2lvbiBpdCB3aWxsIHJlcG9ydCcpOwogIGFzc2VydC5lcXVhbChT
dHJpbmcobVszXSkucmVwbGFjZSgvLCQvLCAnJyksIHdhbnQsCiAgICAnYW5kIGl0IG11c3QgYmUgdGhlIE1FUkdFXCdzIHZl
cnNpb24sIHJlYWQgZnJvbSB0aGUgbWVyZ2UgLSB0aGUgc3RhbmQtaW4gc2F5cyB0aGUgbWVyZ2UgY2FycmllcyAnICsgd2Fu
dCArICc6ICcgKyBtWzBdKTsKfSBmaW5hbGx5IHsKICB0cnkgeyBmeC5jbGVhbnVwKCk7IH0gY2F0Y2ggKGUpIHsgLyogYWxy
ZWFkeSBnb25lICovIH0KfQoKY29uc29sZS5sb2coJ29rIC0gdGhlIExBTkRFRCBsaW5lIGNhcnJpZXMgdGhlIHZlcnNpb24g
dGhlIG1lcmdlIGNhcnJpZXMnKTsK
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
if "'44.5.0'" not in on_base:
    sys.exit('prep: the base guard is not the one this round repairs')
if 'zq7carryversion' in on_base:
    sys.exit('prep: the base guard already names its probe files this way - nothing to do, do not land an empty round')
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
