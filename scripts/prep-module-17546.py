#!/usr/bin/env python3
"""Round 17546 (w29, kit): round14889 drives the re-apply decision the lander actually has."""
import base64
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '17546'
G = 'tests/round14889-the-check-after-a-re-apply-asks-about-this-round.test.cjs'
PREP = 'scripts/prep-module-' + N + '.py'
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAzMCBzCi8vIFJvdW5kIDE0ODg5ICh3MTMpLCBmcm9tIG1haW4gYW5kIHcyNCdzIGZvdXIgYXR0
ZW1wdHM6IHRoZSBjaGVjayBhZnRlciBhIHJlLWFwcGx5IGFza3Mgd2hldGhlciB0aGUgbW92ZSB0b3VjaGVkIHRoaXMgcm91
bmQuCi8vIFJvdW5kIDE3NTQ2ICh3MjkpOiB0aGUgZGVjaXNpb24gdGhpcyBndWFyZCBkcml2ZXMgaXMgbm8gbG9uZ2VyIGEg
d3JhcHBlciBjYWxsZWQgc3RhbGVfbW92ZV92ZXJkaWN0IC0gbGFuZC5weSBhbnN3ZXJzCi8vIHRoZSBzYW1lIHF1ZXN0aW9u
IHdpdGggbW92ZV90b3VjaGVzX291cnMgKGxpbmUtbGV2ZWwsIHdpdGggcGFja2FnZS5qc29uIGFuZCB0aGUgbGVkZ2VyIGV4
ZW1wdCksIGFuZCB0aGUgcmUtYXBwbHkKLy8gbG9vcCBpbiBtYWluKCkgY2FsbHMgaXQuIFRoZSBndWFyZCBrZWVwcyBib3Ro
IGRpcmVjdGlvbnMgYW5kIGFza3MgdGhlIGZ1bmN0aW9uIHRoZSBsYW5kZXIgaXRzZWxmIGFza3MuCi8vCi8vIFRoZSBmaXJz
dCBjaGVjayByZS1hcHBsaWVzIGEgcm91bmQgb250byBhIHRpcCB0aGF0IG1vdmVkIGluIGZpbGVzIHRoZSByb3VuZCBkb2Vz
IG5vdCB0b3VjaC4gVGhlIHJvdW5kJ3Mgb3duIHRlc3QgdGhlbiBydW5zIC0KLy8gODAgcyBmb3IgdGhlIHJvdW5kcyB0aGF0
IG5lZWQgaXQgLSBhbmQgaW4gdGhhdCB0aW1lIHRoZSB0aXAgbW92ZXMgYWdhaW4uIFRoZSBzZWNvbmQgY2hlY2sgdXNlZCB0
aGUgcGxhaW4gc3RhbGVuZXNzIHJ1bGUsIHNvCi8vIGl0IHJlZnVzZWQgdGhlIGxhbmRpbmcgZm9yIGEgbW92ZSBub2JvZHkg
aGFkIGFza2VkIGFib3V0OiBhIHJvdW5kIHdob3NlIHRlc3QgdGFrZXMgODAgcyBjb3VsZCBub3QgbGFuZCBhdCBhbGwgYXQg
dG9kYXkncyByYXRlLgovLwovLyBUaGUgZ3VhcmQgZHJpdmVzIHRoZSBkZWNpc2lvbiBpdHNlbGYsIGJvdGggd2F5czogYSBt
b3ZlIHRoYXQgdG91Y2hlcyBub25lIG9mIHRoZSByb3VuZCdzIGZpbGVzIHNheXMgcmVhcHBseSwgYW5kIGEgbW92ZSB0aGF0
Ci8vIHRvdWNoZXMgdGhlbSBzYXlzIHJlZnVzZS4gR2V0dGluZyB0aGlzIGJhY2t3YXJkcyBlaXRoZXIgd2F5IGlzIHdvcnNl
IHRoYW4gdGhlIGJ1ZyAtIG9uZSBsYW5kcyBhIHJlYWwgY29uZmxpY3QsIHRoZSBvdGhlcgovLyBwdXRzIHRoZSByZWZ1c2Fs
IGJhY2suCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCB7IGV4ZWNGaWxlU3lu
YyB9ID0gcmVxdWlyZSgnbm9kZTpjaGlsZF9wcm9jZXNzJyk7CmNvbnN0IHBhdGggPSByZXF1aXJlKCdub2RlOnBhdGgnKTsK
Y29uc3QgUk9PVCA9IHBhdGgucmVzb2x2ZShfX2Rpcm5hbWUsICcuLicpOwpjb25zdCBkcml2ZXIgPSBgCmltcG9ydCBqc29u
LCBzeXMKc3lzLnBhdGguaW5zZXJ0KDAsICR7SlNPTi5zdHJpbmdpZnkocGF0aC5qb2luKFJPT1QsICdzY3JpcHRzJykpfSkK
aW1wb3J0IGxhbmQKCmNsYXNzIEdpdDoKICAgIGRlZiBfX2luaXRfXyhzZWxmLCBtb3ZlZCwgcmFuZ2VzKToKICAgICAgICBz
ZWxmLm1vdmVkID0gbW92ZWQKICAgICAgICBzZWxmLnJhbmdlcyA9IHJhbmdlcwogICAgZGVmIF9fY2FsbF9fKHNlbGYsICph
KToKICAgICAgICBjbGFzcyBSOgogICAgICAgICAgICByZXR1cm5jb2RlID0gMAogICAgICAgICAgICBzdGRvdXQgPSAnJwog
ICAgICAgICAgICBzdGRlcnIgPSAnJwogICAgICAgIHIgPSBSKCkKICAgICAgICBpZiBhWzoyXSA9PSAoJ2RpZmYnLCAnLS1u
YW1lLW9ubHknKToKICAgICAgICAgICAgci5zdGRvdXQgPSAnXFxuJy5qb2luKHNlbGYubW92ZWQpICsgJ1xcbicKICAgICAg
ICAgICAgcmV0dXJuIHIKICAgICAgICByLnN0ZG91dCA9IHNlbGYucmFuZ2VzCiAgICAgICAgcmV0dXJuIHIKCm91cnMgPSBb
J2RvY3MvcHJvYmUuanMnLCAndGVzdHMvcHJvYmUudGVzdC5janMnXQpkZWYgdmVyZGljdChtb3ZlZCwgcmFuZ2VzKToKICAg
IHJldHVybiAncmVmdXNlJyBpZiBsYW5kLm1vdmVfdG91Y2hlc19vdXJzKCcvdG1wJywgJ2Jhc2UnLCAndGlwJywgb3Vycywg
Z2l0PUdpdChtb3ZlZCwgcmFuZ2VzKSkgZWxzZSAncmVhcHBseScKb3V0ID0gewogICd1bnRvdWNoZWQnOiB2ZXJkaWN0KFsn
ZG9jcy9vdGhlci5tZCddLCAnJyksCiAgJ3RvdWNoZWQnOiAgIHZlcmRpY3QoWydkb2NzL3Byb2JlLmpzJ10sICdAQCAtMSwz
ICsxLDRAQFxcbiBhXFxuIGJcXG4gY1xcbicpLAp9CnByaW50KCdSRVNVTFQgJyArIGpzb24uZHVtcHMob3V0KSkKYDsKY29u
c3Qgb3V0ID0gZXhlY0ZpbGVTeW5jKCdweXRob24zJywgWyctYycsIGRyaXZlcl0sIHsgZW5jb2Rpbmc6ICd1dGY4JyB9KTsK
Y29uc3QgbSA9IG91dC5tYXRjaCgvUkVTVUxUIChcey4qXH0pLyk7CmFzc2VydC5vayhtLCAndGhlIHByb2JlIHNob3VsZCBw
cmludCBpdHMgZGVjaXNpb246ICcgKyBvdXQuc2xpY2UoLTQwMCkpOwpjb25zdCB2ZXJkaWN0ID0gSlNPTi5wYXJzZShtWzFd
KTsKYXNzZXJ0LmVxdWFsKHZlcmRpY3QudW50b3VjaGVkLCAncmVhcHBseScsCiAgJ2EgdGlwIHRoYXQgbW92ZWQgaW4gZmls
ZXMgdGhpcyByb3VuZCBkb2VzIG5vdCB0b3VjaCBtdXN0IGJlIHJlLWFwcGxpZWQgb250bywgbm90IHJlZnVzZWQgLSB0aGUg
cm91bmQgaGFzIGFscmVhZHkgYmVlbiAnCiAgKyAncmUtYXBwbGllZCBvbmNlIGZvciBleGFjdGx5IHRoYXQgcmVhc29uLCBh
bmQgdGhlIHRpcCBtb3ZlcyBhZ2FpbiB3aGlsZSBpdHMgb3duIHRlc3QgcnVucycpOwphc3NlcnQuZXF1YWwodmVyZGljdC50
b3VjaGVkLCAncmVmdXNlJywKICAnYW5kIGEgdGlwIHRoYXQgbW92ZWQgaW4gYSBmaWxlIHRoaXMgcm91bmQgdG91Y2hlcyBp
cyBzdGlsbCBhIHJlZnVzYWwgLSB0aGF0IGNvbmZsaWN0IGlzIHJlYWwsIGFuZCBsYW5kaW5nIGl0IHdvdWxkIGJlIHdvcnNl
ICcKICArICd0aGFuIHRoZSB3YWl0Jyk7CmNvbnNvbGUubG9nKCdvayAtIGEgcmUtYXBwbHkgcmVmdXNlcyBvbmx5IGEgbW92
ZSB0aGF0IHRvdWNoZXMgdGhpcyByb3VuZCcpOwo=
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
if 'land.stale_move_verdict(' not in on_base:
    sys.exit('prep: the base guard does not drive stale_move_verdict - it is not the guard this round repairs')
if 'move_touches_ours' in on_base:
    sys.exit('prep: the base guard already drives move_touches_ours - nothing to do, do not land an empty round')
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
