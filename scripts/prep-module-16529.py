#!/usr/bin/env python3
"""Round 16529 (w2): the share Add line is not overwritten by the language pass."""
import base64
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = '16529'
G = 'tests/round16529-share-add-says-it-added.browser.cjs'
PREP = 'scripts/prep-module-16529.py'
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAyMDAgcyAtIGl0IG9wZW5zIGEgc2hhcmUgbGluaywgcHJlc3NlcyBBZGQsIGFuZCByZWFkcyB0aGUg
bGluZSB0aGUgcmVsb2FkIGxlYXZlcy4KLy8gUnVuOiBub2RlIHRlc3RzL3JvdW5kMTY1Mjktc2hhcmUtYWRkLXNheXMtaXQtYWRk
ZWQuYnJvd3Nlci5janMKLy8gUm91bmQgMTY1MjkgKHcyKTogYWZ0ZXIgIkFkZCB0byBteSBwbGF5bGlzdHMiIHRoZSBzaGFyZWQg
cGxheWxpc3QgZGlkIGxhbmQsIGJ1dCB0aGUgbGluZSB0aGF0IHNheXMgc28gd2FzIHdyaXR0ZW4gYmVmb3JlIHRoZQovLyBhcHAn
cyBsYW5ndWFnZSBwYXNzLCB3aGljaCBwdXQgdGhlIHBsYWNlaG9sZGVyIGJhY2sgLSBzbyB0aGUgb25lIG1vbWVudCB0aGUgcGVy
c29uIG5lZWRzIHRvIGtub3cgaXQgd29ya2VkIHNhaWQgbm90aGluZy4KLy8gTWVhc3VyZWQgYXQgMzkweDg0NCBvbiB0aGUgYmFz
ZTogdGhlIHN0b3JlIGhlbGQgU2hhcmVNaXggd2l0aCAyIHZpZGVvcyBhbmQgI3BsTXNnIHJlYWQgIkFkZCB2aWRlb3MgdG8gdGhl
IHF1ZXVlLCBnaXZlIGl0IGEKLy8gbmFtZSwgYW5kIHNhdmUgaXQuIiBpbnN0ZWFkIG9mICJBZGRlZCB0aGUgc2hhcmVkIHBsYXls
aXN0ICJTaGFyZU1peCIuIi4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7Cgpwcm9jZXNzLmNo
ZGlyKF9fZGlybmFtZSArICcvLi4nKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3Qg
fSkgPT4gewogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgYXdhaXQgcC5h
ZGRJbml0U2NyaXB0KCgpID0+IHsKICAgIHRyeSB7CiAgICAgIGlmICghbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWd1YXJkLXNl
ZWRlZCcpKSB7CiAgICAgICAgT2JqZWN0LmtleXMobG9jYWxTdG9yYWdlKS5mb3JFYWNoKChrKSA9PiB7IGlmIChrLmluZGV4T2Yo
J3ZwLScpID09PSAwKSBsb2NhbFN0b3JhZ2UucmVtb3ZlSXRlbShrKTsgfSk7CiAgICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0o
J3ZwLWd1YXJkLXNlZWRlZCcsICcxJyk7CiAgICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXRvdXIudjEnLCAnMScpOwog
ICAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFu
Z1BpY2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcGxh
eWxpc3RzLnYxJywgSlNPTi5zdHJpbmdpZnkoW10pKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbGlicmFyeS52
MScsIEpTT04uc3RyaW5naWZ5KHsgcXVldWU6IFtdLCBoaXN0OiBbXSwgbGF0ZXI6IFtdLCBmYXZzOiBbXSB9KSk7CiAgICAgIH0K
ICAgIH0gY2F0Y2ggKGUpIHt9CiAgfSk7CiAgYXdhaXQgYm9vdCgpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoOTAwKTsKICBj
b25zdCBvcmlnaW4gPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IGxvY2F0aW9uLm9yaWdpbik7CiAgY29uc3QgcGF5bG9hZCA9IGF3
YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3Qgc2hhcmUgPSB7IG46ICdTaGFyZU1peCcsIHY6IFtbJ3ZpZDAwYWJjZGVm
JywgJ1YwJ10sIFsndmlkMDFhYmNkZWYnLCAnVjEnXV0gfTsKICAgIHJldHVybiBidG9hKHVuZXNjYXBlKGVuY29kZVVSSUNvbXBv
bmVudChKU09OLnN0cmluZ2lmeShzaGFyZSkpKSkucmVwbGFjZSgvXCsvZywgJy0nKS5yZXBsYWNlKC9cLy9nLCAnXycpLnJlcGxh
Y2UoLz0rJC8sICcnKTsKICB9KTsKICBhd2FpdCBwLmdvdG8ob3JpZ2luICsgJy8/cGw9JyArIHBheWxvYWQsIHsgd2FpdFVudGls
OiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2sz
MjUsIG51bGwsIHsgdGltZW91dDogOTAwMDAgfSkuY2F0Y2goKCkgPT4ge30pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTIw
MCk7CiAgY29uc3QgYmFubmVyID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBiID0gZG9jdW1lbnQuZ2V0RWxl
bWVudEJ5SWQoJ3BsU2hhcmVCYW5uZXInKTsKICAgIHJldHVybiBiID8gKGIuaW5uZXJUZXh0IHx8ICcnKS5yZXBsYWNlKC9cbi9n
LCAnIHwgJykuc2xpY2UoMCwgMTYwKSA6ICcnOwogIH0pOwogIGFzc2VydC5tYXRjaChiYW5uZXIsIC9TaGFyZWQgcGxheWxpc3Qv
LCAndGhlIHNoYXJlIGxpbmsgb2ZmZXJzIHRoZSBwbGF5bGlzdCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShiYW5uZXIpKTsKCiAg
Y29uc3QgbmF2ID0gcC53YWl0Rm9yTmF2aWdhdGlvbih7IHdhaXRVbnRpbDogJ2RvbWNvbnRlbnRsb2FkZWQnLCB0aW1lb3V0OiA2
MDAwMCB9KS5jYXRjaCgoKSA9PiBudWxsKTsKICBjb25zdCBjbGlja2VkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBj
b25zdCBiID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BsU2hhcmVCYW5uZXInKTsKICAgIGNvbnN0IGJ0biA9IGIgJiYgWy4u
LmIucXVlcnlTZWxlY3RvckFsbCgnYnV0dG9uJyldLmZpbmQoKGUpID0+IC9hZGQvaS50ZXN0KChlLnRleHRDb250ZW50IHx8ICcn
KS50cmltKCkpKTsKICAgIGlmICghYnRuKSByZXR1cm4gJ25vIGJ1dHRvbic7CiAgICBidG4uY2xpY2soKTsKICAgIHJldHVybiAn
Y2xpY2tlZCc7CiAgfSk7CiAgYXNzZXJ0LmVxdWFsKGNsaWNrZWQsICdjbGlja2VkJywgJ3RoZSBiYW5uZXIgb2ZmZXJzIEFkZCB0
byBteSBwbGF5bGlzdHMnKTsKICBhd2FpdCBuYXY7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBN
YWluT2szMjUsIG51bGwsIHsgdGltZW91dDogOTAwMDAgfSkuY2F0Y2goKCkgPT4ge30pOwogIGF3YWl0IHAud2FpdEZvclRpbWVv
dXQoMTUwMCk7CiAgY29uc3QgYWZ0ZXIgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IHBscyA9IEpTT04ucGFy
c2UobG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLXBsYXlsaXN0cy52MScpIHx8ICdbXScpOwogICAgY29uc3QgbSA9IGRvY3VtZW50
LmdldEVsZW1lbnRCeUlkKCdwbE1zZycpOwogICAgcmV0dXJuIHsgc3RvcmU6IHBscy5tYXAoKHgpID0+IHgubmFtZSArICc6JyAr
IHguaXRlbXMubGVuZ3RoKSwgbXNnOiBtID8gbS50ZXh0Q29udGVudC50cmltKCkgOiAnJyB9OwogIH0pOwogIGFzc2VydC5kZWVw
RXF1YWwoYWZ0ZXIuc3RvcmUsIFsnU2hhcmVNaXg6MiddLCAndGhlIHNoYXJlZCBwbGF5bGlzdCBpcyBzYXZlZCwgZ290ICcgKyBK
U09OLnN0cmluZ2lmeShhZnRlci5zdG9yZSkpOwogIGFzc2VydC5tYXRjaChhZnRlci5tc2csIC9BZGRlZCB0aGUgc2hhcmVkIHBs
YXlsaXN0ICJTaGFyZU1peCIvLCAnYW5kIHRoZSBhcHAgc2F5cyBpdCBhZGRlZCBpdCwgZ290ICcgKyBKU09OLnN0cmluZ2lmeShh
ZnRlci5tc2cpKTsKICBjb25zb2xlLmxvZygnUEFTUyB0aGUgc2hhcmVkIHBsYXlsaXN0IGlzIHNhdmVkIGFuZCB0aGUgbGluZSBz
YXlzIGl0IHdhcyBhZGRlZCcpOwp9KTsK
"""
ANCHOR = 'var added = sessionStorage.getItem("vp-plshare-added");'
OLD = ANCHOR + '\n    if (added) { sessionStorage.removeItem("vp-plshare-added"); if (plMsg) plMsg.textContent = T("Added the shared playlist {name}.").replace("{name}", "\\"" + added + "\\""); }'
NEW = (ANCHOR + '\n'
       '    if (added) {\n'
       '      sessionStorage.removeItem("vp-plshare-added");\n'
       '      /* Round 16529 (w2): this line was written here, before the app\'s language pass, and that pass puts the\n'
       '         placeholder back into #plMsg - so the one moment the person needs to know the shared playlist landed said\n'
       '         nothing. Measured at 390x844: the store held ShareMix with 2 videos and the line read the placeholder. The\n'
       '         sentence is written once and again through the app\'s own relanguage hook, which every language change calls. */\n'
       '      var sayAdded37469 = function () { try { if (plMsg) plMsg.textContent = T("Added the shared playlist {name}.").replace("{name}", "\\"" + added + "\\""); } catch (eSay) {} };\n'
       '      sayAdded37469();\n'
       '      try { (window.__relang = window.__relang || []).push(sayAdded37469); } catch (eRel) {}\n'
       '    }')


def read(p):
    with io.open(os.path.join(ROOT, p), encoding='utf-8', newline='') as fh:
        return fh.read()


def write(p, t):
    with io.open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='') as fh:
        fh.write(t)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


base = os.environ.get('VP_BASE') or (sys.argv[1] if len(sys.argv) > 1 and re.fullmatch(r'[0-9a-f]{40}', sys.argv[1]) else run(['git', 'rev-parse', 'HEAD']).strip())
# The lander re-applies this prep inside the lock on a base that may have moved: reset the tree to that base first, so a file
# another lane deleted between the plan and the lock is not read as a removal this round has to declare.
if os.environ.get('VP_BASE'):
    subprocess.run(['git', 'reset', '--hard', '--quiet', os.environ['VP_BASE']], cwd=ROOT, check=False)

page = run(['git', 'show', base + ':index.html'])
if 'Round 16529' in page:
    print('prep: the tree already carries the change')
else:
    if page.count(OLD) != 1:
        sys.exit('prep: the share-add line appears %d times' % page.count(OLD))
    page = page.replace(OLD, NEW, 1)
write('index.html', page)
write(G, base64.b64decode(''.join(GUARD_B64.split())).decode())
try:
    _self = os.path.abspath(__file__)
    _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as _e:
    print('prep: could not write itself into the tree: ' + str(_e))

FILES = ['index.html', G, PREP]
module = '/tmp/patch-module-16529.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete')
print('patch ' + module)
