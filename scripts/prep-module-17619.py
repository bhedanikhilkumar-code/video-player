#!/usr/bin/env python3
"""Round 17619 (w29, kit): the untagged-merge sweep guard hands the sweep merges, not commits."""
import base64
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '17619'
G = 'tests/round14978-a-landing-publishes-an-untagged-merge.test.cjs'
PREP = 'scripts/prep-module-' + N + '.py'
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiA0MCBzCi8vIFJvdW5kIHcxMywgZnJvbSBtYWluIGFuZCAxNDk2MjogYSBtZXJnZSB3aG9zZSB2
ZXJzaW9uIG5vdGhpbmcgbmFtZWQgaXMgcHVibGlzaGVkIGJ5IHRoZSBuZXh0IGxhbmRpbmcuCi8vCi8vIDE0OTYyIG1lcmdl
ZCBhdCA1MzViNDY4MTkgY2FycnlpbmcgMTI0LjguMCBhbmQgbm8gdGFnIHYxMjQuOCBleGlzdGVkLiBBIGxhbmRpbmcgcHVi
bGlzaGVzIG9ubHkgd2hlbiBpdHMgZmlsZSBsaXN0IGRlY2xhcmVzCi8vIHBhY2thZ2UuanNvbiwgYW5kIGEgY2FsbCBraWxs
ZWQgYmV0d2VlbiB0aGUgbWVyZ2UgYW5kIHRoZSBwdWJsaXNoIGxlYXZlcyBub3RoaW5nIGJlaGluZCAtIHRoZSByZXN1bWUg
cGF0aCBuZWVkcyB0aGF0IHJvdW5kIHRvCi8vIGJlIGxhbmRlZCBhZ2FpbiwgYW5kIHJvdW5kcy9uZWVkcy10YWcubWQgb25s
eSByZWNvcmRzIHB1Ymxpc2hlcyB0aGF0IHdlcmUgYXR0ZW1wdGVkIGFuZCBmYWlsZWQuIFNvIHRoZSBxdWVzdGlvbiBpcyBh
c2tlZCBvZgovLyBtYWluIGl0c2VsZiwgYXQgdGhlIHN0YXJ0IG9mIGV2ZXJ5IGxhbmRpbmc6IHdoaWNoIG9mIHRoZSBsYXN0
IG1lcmdlcyBjYXJyaWVzIGEgdmVyc2lvbiBubyB0YWcgbmFtZXM/Ci8vCi8vIFRoZSBndWFyZCBoYW5kcyB0aGUgc3dlZXAg
YSBtYWluIHdpdGggdHdvIG1lcmdlcyAtIG9uZSB3aG9zZSB2ZXJzaW9uIGlzIHRhZ2dlZCwgb25lIHdob3NlIHZlcnNpb24g
aXMgbm90IC0gYW5kIGFza3Mgd2hhdCBpdAovLyBwdWJsaXNoZXM6IHRoZSB1bnRhZ2dlZCBvbmUsIGFuZCBvbmx5IHRoYXQg
b25lLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKY29uc3QgeyBleGVjRmlsZVN5bmMg
fSA9IHJlcXVpcmUoJ25vZGU6Y2hpbGRfcHJvY2VzcycpOwpjb25zdCBmcyA9IHJlcXVpcmUoJ25vZGU6ZnMnKTsKY29uc3Qg
b3MgPSByZXF1aXJlKCdub2RlOm9zJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsKCmNvbnN0IFJPT1Qg
PSBwYXRoLnJlc29sdmUoX19kaXJuYW1lLCAnLi4nKTsKY29uc3QgTEFORCA9IHBhdGguam9pbihST09ULCAnc2NyaXB0cycs
ICdsYW5kLnB5Jyk7CmNvbnN0IHByb2JlID0gWwogICdpbXBvcnQgYmFzZTY0LCBpbXBvcnRsaWIudXRpbCwganNvbiwgc3lz
JywKICAnc3BlYyA9IGltcG9ydGxpYi51dGlsLnNwZWNfZnJvbV9maWxlX2xvY2F0aW9uKCJsYW5kIiwgc3lzLmFyZ3ZbMV0p
JywKICAnbGFuZCA9IGltcG9ydGxpYi51dGlsLm1vZHVsZV9mcm9tX3NwZWMoc3BlYyk7IHNwZWMubG9hZGVyLmV4ZWNfbW9k
dWxlKGxhbmQpJywKICAnaWYgbm90IGhhc2F0dHIobGFuZCwgInN3ZWVwX3VudGFnZ2VkX21lcmdlcyIpOicsCiAgJyAgICBw
cmludCgiU1dFRVAtTUlTU0lORyIpJywKICAnICAgIHJhaXNlIFN5c3RlbUV4aXQoMCknLAogICd0YWdnZWQsIHVudGFnZ2Vk
ID0gImEiICogNDAsICJiIiAqIDQwJywKICAnZGVmIGJvZHkodmVyc2lvbik6JywKICAnICAgIHJldHVybiB7ImNvbnRlbnQi
OiBiYXNlNjQuYjY0ZW5jb2RlKGpzb24uZHVtcHMoeyJ2ZXJzaW9uIjogdmVyc2lvbn0pLmVuY29kZSgpKS5kZWNvZGUoKX0n
LAogICdkZWYgZmFrZV9hcGkobWV0aG9kLCBwYXRoLCAqYSwgKiprKTonLAogICcgICAgaWYgImNvbW1pdHM/c2hhPW1haW4i
IGluIHBhdGg6JywKICAvLyBSb3VuZCAxNzYxOCAodzI5KTogcmVjZW50X21lcmdlX3NoYXMgc3dlZXBzIG9ubHkgYSBjb21t
aXQgd2l0aCB0d28gcGFyZW50cyAtIGEgcm91bmQgY29tbWl0IGlzIG5ldmVyIGEgbWVyZ2UsIGFuZAogIC8vIGFza2luZyBm
b3IgaXRzIHRhZyByZWNvcmRlZCBhIGRlYnQgdGhhdCBkaWQgbm90IGV4aXN0LiBUaGUgc3R1YiBoYW5kcyB0aGUgc3dlZXAg
dHdvIG1lcmdlcywgbm90IHR3byBjb21taXRzLgogICcgICAgICAgIHBhcmVudHMgPSBbeyJzaGEiOiAiYyIgKiA0MH0sIHsi
c2hhIjogImQiICogNDB9XScsCiAgJyAgICAgICAgcmV0dXJuIFt7InNoYSI6IHRhZ2dlZCwgInBhcmVudHMiOiBwYXJlbnRz
fSwgeyJzaGEiOiB1bnRhZ2dlZCwgInBhcmVudHMiOiBwYXJlbnRzfV0nLAogICcgICAgaWYgImNvbnRlbnRzL3BhY2thZ2Uu
anNvbiIgaW4gcGF0aDonLAogICcgICAgICAgIHJldHVybiBib2R5KCIxMjQuOS4wIikgaWYgdGFnZ2VkIGluIHBhdGggZWxz
ZSBib2R5KCIxMjQuOC4wIiknLAogICcgICAgcmFpc2UgQXNzZXJ0aW9uRXJyb3IoInVuZXhwZWN0ZWQgQVBJIGNhbGwgIiAr
IHBhdGgpJywKICAnbGFuZC5hcGkgPSBmYWtlX2FwaScsCiAgLy8gUm91bmQgMTc2MTggKHcyOSk6IHRoZSB0YWdnZWQgbWVy
Z2UncyB0YWcgaXMgb24gb3JpZ2luLCBhbmQgYSB0YWcgaXMgbm90IGEgUmVsZWFzZSAtIHRoZSBzd2VlcCBhc2tzIGFib3V0
IHRoZQogIC8vIFJlbGVhc2UgdG9vLCBzbyB0aGUgc3R1YiBhbnN3ZXJzIHRoYXQgcXVlc3Rpb24gaW5zdGVhZCBvZiByYWlz
aW5nIG9uIGEgcGF0aCBpdCBkaWQgbm90IGV4cGVjdC4KICAnbGFuZC50YWdzX29uX29yaWdpbiA9IGxhbWJkYSByb290OiB7
InYxMjQuOSJ9JywKICAnbGFuZC5yZWxlYXNlX2V4aXN0cyA9IGxhbWJkYSB0b2ssIHRhZzogdGFnID09ICJ2MTI0LjkiJywK
ICAncHVibGlzaGVkID0gW10nLAogICdkZWYgZmFrZV9wdWJsaXNoKHRvaywgc2hhKTonLAogICcgICAgcHVibGlzaGVkLmFw
cGVuZChzaGEpJywKICAnICAgIHJldHVybiAidjEyNC44IicsCiAgJ2xhbmQucHVibGlzaF9yZWxlYXNlID0gZmFrZV9wdWJs
aXNoJywKICAnbGFuZC5zd2VlcF91bnRhZ2dlZF9tZXJnZXMoInN0dWItdG9rZW4iKScsCiAgJ3ByaW50KCJQVUJMSVNIRUQg
JXMiICUgKHB1Ymxpc2hlZCwpKScsCiAgJycKXS5qb2luKCdcbicpOwpjb25zdCBvdXQgPSBleGVjRmlsZVN5bmMoJ3B5dGhv
bjMnLCBbJy1jJywgcHJvYmUsIExBTkRdLCB7IGVuY29kaW5nOiAndXRmOCcsIHRpbWVvdXQ6IDMwMDAwIH0pOwpmcy53cml0
ZUZpbGVTeW5jKHBhdGguam9pbihvcy50bXBkaXIoKSwgJ3Itc3dlZXAtc2FpZC50eHQnKSwgb3V0KTsKYXNzZXJ0Lm9rKCEv
U1dFRVAtTUlTU0lORy8udGVzdChvdXQpLAogICd0aGUgbGFuZGluZyBtdXN0IHN3ZWVwIG1haW4gZm9yIG1lcmdlcyB3aG9z
ZSB2ZXJzaW9uIG5vIHRhZyBuYW1lcyAtIDE0OTYyIG1lcmdlZCAxMjQuOC4wIHdpdGggbm8gdjEyNC44IGFuZCBub3RoaW5n
IG5vdGljZWQnKTsKY29uc3QgbSA9IC9QVUJMSVNIRUQgKFxbLipcXSkvLmV4ZWMob3V0KTsKYXNzZXJ0Lm9rKG0sICd0aGUg
c3dlZXAgbXVzdCBzYXkgd2hhdCBpdCBwdWJsaXNoZWQ6ICcgKyBvdXQpOwpjb25zdCBwdWJsaXNoZWQgPSBKU09OLnBhcnNl
KG1bMV0ucmVwbGFjZSgvJy9nLCAnIicpKTsKYXNzZXJ0LmVxdWFsKHB1Ymxpc2hlZC5sZW5ndGgsIDEsCiAgJ2V4YWN0bHkg
b25lIG1lcmdlIGlzIG93ZWQgYSB0YWcgLSB0aGUgb25lIHdob3NlIHZlcnNpb24gbm8gdGFnIG5hbWVzLCBub3QgdGhlIG9u
ZSBhbHJlYWR5IHB1Ymxpc2hlZDogJyArIG91dCk7CmFzc2VydC5lcXVhbChwdWJsaXNoZWRbMF0sICdiJy5yZXBlYXQoNDAp
LAogICdhbmQgaXQgaXMgdGhlIHVudGFnZ2VkIG1lcmdlLCBub3QgdGhlIHRhZ2dlZCBvbmU6ICcgKyBvdXQpOwoKY29uc29s
ZS5sb2coJ29rIC0gdGhlIHN3ZWVwIHB1Ymxpc2hlcyB0aGUgbWVyZ2Ugd2hvc2UgdmVyc2lvbiBub3RoaW5nIG5hbWVkJyk7
Cg==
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
if 'return [{"sha": tagged}, {"sha": untagged}]' not in on_base:
    sys.exit('prep: the base guard is not the one this round repairs')
if 'land.release_exists = lambda' in on_base:
    sys.exit('prep: the base guard already stubs the Release question - nothing to do, do not land an empty round')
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
