#!/usr/bin/env python3
"""Round 17719 (w29, kit): round17710's guard reads the page through page-source.cjs."""
import base64
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '17719'
G = 'tests/round17710-a-stale-bundle-name-and-a-prep-in-the-wrong-language.test.cjs'
PREP = 'scripts/prep-module-' + N + '.py'
GUARD_B64 = """
Ly8gUm91bmQgMTc3MTAgKHc0KSwgZnJvbSB3ODogYSBzdGFsZSBidW5kbGUgbmFtZSBpbiBhIHByZXAncyBwbGFuLCBhbmQg
YSBwcmVwIHJ1biBieSB0aGUgd3JvbmcgaW50ZXJwcmV0ZXIuCi8vCi8vIDEuIEEgd3JhcHBlciBrZWVwcyB0aGUgYnVuZGxl
IG5hbWUgaXQgcmVhZCBmcm9tIGEgZmlsZSBhbiBlYXJsaWVyIHJvdW5kIHdyb3RlLCBhbmQgYSB0ZXN0LW9ubHkgcHJlcCBu
ZXZlciByZXdyaXRlcyBpdCwgc28KLy8gICAgbGFuZC5weSBzYXcgYSBidW5kbGUgaW4gdGhlIGZpbGUgbGlzdCwgY2FsbGVk
IHRoZSByb3VuZCAiYXBwIGNvZGUiIGFuZCByZWZ1c2VkIGl0IGF0IHRoZSBwdWJsaXNoZWQtdmVyc2lvbiBjaGVjay4KLy8g
ICAgV2hlbiB0aGF0IG5hbWUgaXMgb25seSB0aGUgYnVuZGxlIHRoZSBiYXNlJ3Mgb3duIGluZGV4Lmh0bWwgYWxyZWFkeSBj
YXJyaWVzLCBpdCBpcyBub3QgdGhpcyByb3VuZCdzIGZpbGUuCi8vIDIuIEEgd3JhcHBlciB0aGF0IHJhbiBldmVyeSBwcmVw
IHdpdGggcHl0aG9uMyBkaWVkIG9uIGEgLnNoIHByZXAgd2l0aCAiU3ludGF4RXJyb3I6IHNldCAtZXVvIHBpcGVmYWlsIiAt
IHRoZSB3cm9uZwovLyAgICBsYW5ndWFnZSwgd2hpY2ggcmVhZHMgbGlrZSBhIGJyb2tlbiBwcmVwLiBUaGUgZXh0ZW5zaW9u
IGRlY2lkZXMsIGFuZCBhIGNvbW1hbmQgdGhhdCBkaXNhZ3JlZXMgaXMgcmVmdXNlZCBiZWZvcmUgaXQgcnVucy4KY29uc3Qg
YXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CmNvbnN0IGZzID0gcmVxdWlyZSgnbm9kZTpmcycpOwpj
b25zdCBwYXRoID0gcmVxdWlyZSgnbm9kZTpwYXRoJyk7CmNvbnN0IHsgZXhlY0ZpbGVTeW5jIH0gPSByZXF1aXJlKCdub2Rl
OmNoaWxkX3Byb2Nlc3MnKTsKCmNvbnN0IFJPT1QgPSBwYXRoLmpvaW4oX19kaXJuYW1lLCAnLi4nKTsKCmNvbnN0IGNvZGUg
PSAnaW1wb3J0IGpzb24sIHN5cywgaW1wb3J0bGliLnV0aWxcbicgKwogICdzcGVjID0gaW1wb3J0bGliLnV0aWwuc3BlY19m
cm9tX2ZpbGVfbG9jYXRpb24oImxhbmQiLCBzeXMuYXJndlsxXSlcbicgKwogICdtID0gaW1wb3J0bGliLnV0aWwubW9kdWxl
X2Zyb21fc3BlYyhzcGVjKVxuJyArCiAgJ3NwZWMubG9hZGVyLmV4ZWNfbW9kdWxlKG0pXG4nICsKICAnY21kcyA9IFsicHl0
aG9uMyAvZG93bmxvYWRzL3ByZXAtWC5zaCIsICJzaCAvZG93bmxvYWRzL3ByZXAtWC5zaCIsICJiYXNoIC9kb3dubG9hZHMv
cHJlcC1YLnNoIixcbicgKwogICcgICAgICAgICJweXRob24zIC9kb3dubG9hZHMvcHJlcC1YLnB5IiwgImVudiBWUF9OVU09
MSBweXRob24zIC9kb3dubG9hZHMvcHJlcC1YLnB5IDEgLS1raXQgayIsXG4nICsKICAnICAgICAgICAiYmFzaCAvZG93bmxv
YWRzL3ByZXAtWC5weSIsICJweXRob24zIHNjcmlwdHMvbGFuZC5weSAtLW51bWJlciJdXG4nICsKICAncHJpbnQoanNvbi5k
dW1wcyh7Im1pc21hdGNoIjogW20ucHJlcF9pbnRlcnByZXRlcl9taXNtYXRjaChjKSBmb3IgYyBpbiBjbWRzXSxcbicgKwog
ICcgICAgICAgICAgICAgICAgICAiYnVuZGxlIjogbS5iYXNlX2J1bmRsZV9uYW1lKCIuIiwgIm9yaWdpbi9tYWluIil9KSlc
bic7CmNvbnN0IHJlYWQgPSBKU09OLnBhcnNlKGV4ZWNGaWxlU3luYygncHl0aG9uMycsIFsnLWMnLCBjb2RlLCBwYXRoLmpv
aW4oUk9PVCwgJ3NjcmlwdHMnLCAnbGFuZC5weScpXSwKICB7IGN3ZDogUk9PVCwgZW5jb2Rpbmc6ICd1dGY4JywgdGltZW91
dDogNjAwMDAgfSkudHJpbSgpLnNwbGl0KCdcbicpLnBvcCgpKTsKCi8vIHRoZSB3cm9uZyBsYW5ndWFnZSBpcyByZWZ1c2Vk
IGJ5IG5hbWUsIGFuZCB0aGUgcmlnaHQgb25lIGlzIG5vdAphc3NlcnQuZGVlcEVxdWFsKHJlYWQubWlzbWF0Y2gsIFtbJ3B5
dGhvbjMnLCAnL2Rvd25sb2Fkcy9wcmVwLVguc2gnXSwgbnVsbCwgbnVsbCwgbnVsbCwgbnVsbCwgWydiYXNoJywgJy9kb3du
bG9hZHMvcHJlcC1YLnB5J10sIG51bGxdLAogICdhIHByZXAgZmlsZSBydW4gYnkgdGhlIHdyb25nIGludGVycHJldGVyIGlz
IG5hbWVkLCBhbmQgdGhlIHNhbWUgZmlsZSBydW4gYnkgaXRzIG93biBpbnRlcnByZXRlciBpcyBub3Q6ICcKICArIEpTT04u
c3RyaW5naWZ5KHJlYWQubWlzbWF0Y2gpKTsKCi8vIHRoZSBiYXNlJ3Mgb3duIGJ1bmRsZSwgcmVhZCBmcm9tIHRoZSBiYXNl
IHJhdGhlciB0aGFuIGZyb20gYSB3cmFwcGVyJ3MgZmlsZQovLyBSb3VuZCAxNzcxOSAodzI5KTogdGhlIHBhZ2UgaXMgcmVh
ZCB0aHJvdWdoIHRlc3RzL3BhZ2Utc291cmNlLmNqcywgdGhlIG9uZSBwbGFjZSBldmVyeSBzb3VyY2UgcmVhZGVyIGdvZXMg
LSB0aGUgcmF3Ci8vIHZpZXcsIGJlY2F1c2UgdGhpcyBsaW5lIGlzIGFib3V0IHRoZSBzY3JpcHQgdGFnIHRoZSBwYWdlIHNp
dHMgb24gZGlzayB3aXRoLCBub3QgdGhlIHNjcmlwdCBpbmxpbmVkIGludG8gaXQuCmNvbnN0IG9uRGlzayA9IChyZXF1aXJl
KCcuL3BhZ2Utc291cmNlLmNqcycpLnJhdyhST09UKS5tYXRjaCgvYXBwLTFcLlswLTlhLWZdezEwfVwuanMvZykgfHwgW10p
Owphc3NlcnQuZXF1YWwobmV3IFNldChvbkRpc2spLnNpemUsIDEsICd0aGUgdHJlZSBuYW1lcyBvbmUgYnVuZGxlLCBzbyB0
aGUgY2hlY2sgYmVsb3cgaXMgYWJvdXQgb25lIG5hbWU6ICcgKyBKU09OLnN0cmluZ2lmeShvbkRpc2spKTsKYXNzZXJ0LmVx
dWFsKHJlYWQuYnVuZGxlLCBvbkRpc2tbMF0sCiAgJ3RoZSBidW5kbGUgdGhlIGJhc2UgY2FycmllcyBpcyByZWFkIGZyb20g
aXRzIGluZGV4Lmh0bWw6ICcgKyByZWFkLmJ1bmRsZSArICcgdnMgJyArIG9uRGlza1swXSk7CgovLyB0aGUgd2lyaW5nOiB0
aGUgcmVmdXNhbCBkcm9wcyBhIHN0YWxlIG5hbWUgYmVmb3JlIGl0IHJlZnVzZXMsIGFuZCB0aGUgcHJlcCBpcyBjaGVja2Vk
IGJlZm9yZSBpdCBydW5zCmNvbnN0IHNvdXJjZSA9IGZzLnJlYWRGaWxlU3luYyhwYXRoLmpvaW4oUk9PVCwgJ3NjcmlwdHMn
LCAnbGFuZC5weScpLCAndXRmOCcpOwphc3NlcnQuZXF1YWwoc291cmNlLnNwbGl0KCdfYmFzZV9idW5kbGUgPSBiYXNlX2J1
bmRsZV9uYW1lKHJvb3QsIGFyZ3MuYmFzZSknKS5sZW5ndGggLSAxLCAxLAogICd0aGUgcHVibGlzaGVkLXZlcnNpb24gcmVm
dXNhbCBhc2tzIHRoZSBiYXNlIGZvciBpdHMgb3duIGJ1bmRsZSBvbmNlJyk7CmFzc2VydC5lcXVhbChzb3VyY2Uuc3BsaXQo
J19taXNtID0gcHJlcF9pbnRlcnByZXRlcl9taXNtYXRjaChhcmdzLnByZXApJykubGVuZ3RoIC0gMSwgMSwKICAnYW5kIHRo
ZSBwcmVwIGlzIGNoZWNrZWQgZm9yIGl0cyBpbnRlcnByZXRlciBvbmNlLCBiZWZvcmUgaXQgcnVucycpOwoKY29uc29sZS5s
b2coJ1BBU1MgYSBzdGFsZSBidW5kbGUgbmFtZSBpcyByZWNvZ25pc2VkIGFzIHRoZSBiYXNlXCdzIG93biwgYW5kIGEgcHJl
cCBydW4gYnkgdGhlIHdyb25nIGludGVycHJldGVyIGlzIHJlZnVzZWQgYnkgbmFtZScpOwo=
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
if "fs.readFileSync(path.join(ROOT, 'index.html')" not in on_base:
    sys.exit('prep: the base guard is not the one this round repairs')
if 'page-source.cjs' in on_base:
    sys.exit('prep: the base guard already reads through page-source.cjs - nothing to do, do not land an empty round')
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
