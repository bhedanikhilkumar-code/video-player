#!/usr/bin/env python3
"""Round 16576 (w2): a queue link that replaced nothing says nothing."""
import base64
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = '16576'
G = 'tests/round16576-a-queue-link-that-replaced-nothing-says-nothing.browser.cjs'
PREP = 'scripts/prep-module-16576.py'
GUARD_B64 = """
Ly8gR1VBUkQtQlVER0VUOiAyMDAgcyAtIGl0IG9wZW5zIGEgcXVldWUtc2hhcmUgbGluayB3aXRoIGEgcXVldWUgYWxyZWFkeSBv
biB0aGUgZGV2aWNlLCByZWFkcyB3aGF0IHRoZSBwYWdlIHNheXMsIHRoZW4gYWRkcy4KLy8gUnVuOiBub2RlIHRlc3RzL3JvdW5k
MTY1NzYtYS1xdWV1ZS1saW5rLXRoYXQtcmVwbGFjZWQtbm90aGluZy1zYXlzLW5vdGhpbmcuYnJvd3Nlci5janMKLy8gUm91bmQg
MTY1NzYgKHcyKTogdGhlIGhhbmRvZmYgbm90aWNlIHVuZGVyIHRoZSBxdWV1ZSBzcG9rZSBvbiBldmVyeSA/cT0gbGluayAtICJU
aGlzIGxpbmsncyBxdWV1ZSByZXBsYWNlZCB5b3VycyAtIDEgdmlkZW9zLgovLyBBbHQrWiBicmluZ3MgdGhlIG9sZCBvbmUgYmFj
ay4iIC0gd2hpbGUgbm90aGluZyBoYWQgYmVlbiByZXBsYWNlZDogbWVhc3VyZWQgYXQgMzkweDg0NCB3aXRoIFt2aWQwNV0gb24g
dGhlIGRldmljZSBhbmQgYSBsaW5rCi8vIGNhcnJ5aW5nIHR3byB2aWRlb3MsIHRoZSBxdWV1ZSBzdGlsbCBoZWxkIHZpZDA1IGFu
ZCB0aGUgc2hhcmUgYmFubmVyIHdhcyB3YWl0aW5nIGZvciBhIHRhcC4gVGhlIG5vdGljZSBub3cgc3BlYWtzIG9ubHkgd2hlbgov
LyB0aGUgcXVldWUgcmVhbGx5IHdhcyBlbXB0aWVkIG9uIHRoZSB3YXkgaW4sIGFuZCB0aGUgc2hhcmUgYmFubmVyJ3Mgb3duIEFk
ZCBzdGlsbCB3b3Jrcy4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7Cgpwcm9jZXNzLmNoZGly
KF9fZGlybmFtZSArICcvLi4nKTsKcmVxdWlyZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkg
PT4gewogIGF3YWl0IHAuc2V0Vmlld3BvcnRTaXplKHsgd2lkdGg6IDM5MCwgaGVpZ2h0OiA4NDQgfSk7CiAgYXdhaXQgcC5hZGRJ
bml0U2NyaXB0KCgpID0+IHsKICAgIHRyeSB7CiAgICAgIGlmICghbG9jYWxTdG9yYWdlLmdldEl0ZW0oJ3ZwLWd1YXJkLXNlZWRl
ZCcpKSB7CiAgICAgICAgT2JqZWN0LmtleXMobG9jYWxTdG9yYWdlKS5mb3JFYWNoKChrKSA9PiB7IGlmIChrLmluZGV4T2YoJ3Zw
LScpID09PSAwKSBsb2NhbFN0b3JhZ2UucmVtb3ZlSXRlbShrKTsgfSk7CiAgICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3Zw
LWd1YXJkLXNlZWRlZCcsICcxJyk7CiAgICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXRvdXIudjEnLCAnMScpOwogICAg
ICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1wcmVmcy52MScsIEpTT04uc3RyaW5naWZ5KHsgbGFuZzogJ2VuJywgbGFuZ1Bp
Y2szNjA6IHRydWUsIGxvd0Z4SGludGVkOiB0cnVlIH0pKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcGxheWxp
c3RzLnYxJywgSlNPTi5zdHJpbmdpZnkoW10pKTsKICAgICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbGlicmFyeS52MScs
IEpTT04uc3RyaW5naWZ5KHsgcXVldWU6IFt7IGlkOiAndmlkMDVhYmNkZWYnLCB0aXRsZTogJ01pbmUnLCB0czogMSB9XSwgaGlz
dDogW10sIGxhdGVyOiBbXSwgZmF2czogW10gfSkpOwogICAgICB9CiAgICB9IGNhdGNoIChlKSB7fQogIH0pOwogIGF3YWl0IGJv
b3QoKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDkwMCk7CiAgY29uc3Qgb3JpZ2luID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9
PiBsb2NhdGlvbi5vcmlnaW4pOwogIGNvbnN0IHBheWxvYWQgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IHNo
YXJlID0geyB2OiBbWyd2aWQwMGFiY2RlZicsICdWMCddLCBbJ3ZpZDAxYWJjZGVmJywgJ1YxJ11dIH07CiAgICByZXR1cm4gYnRv
YSh1bmVzY2FwZShlbmNvZGVVUklDb21wb25lbnQoSlNPTi5zdHJpbmdpZnkoc2hhcmUpKSkpLnJlcGxhY2UoL1wrL2csICctJyku
cmVwbGFjZSgvXC8vZywgJ18nKS5yZXBsYWNlKC89KyQvLCAnJyk7CiAgfSk7CiAgYXdhaXQgcC5nb3RvKG9yaWdpbiArICcvP3E9
JyArIHBheWxvYWQsIHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24o
KCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51bGwsIHsgdGltZW91dDogOTAwMDAgfSkuY2F0Y2goKCkgPT4ge30pOwogIGF3
YWl0IHAud2FpdEZvclRpbWVvdXQoMTUwMCk7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IHRyeSB7IHdpbmRvdy52cEV4cGFu
ZFNlY3Rpb24oJ2xpYnJhcnknKTsgfSBjYXRjaCAoZSkge30gfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwoKICBj
b25zdCBzYWlkID0gYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBtID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQo
J3F1ZXVlTW9kZU1zZycpOwogICAgY29uc3QgdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd2cFRvYXN0Jyk7CiAgICBjb25z
dCBsaWIgPSBKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1saWJyYXJ5LnYxJykgfHwgJ3t9Jyk7CiAgICByZXR1
cm4geyBtb2RlTXNnOiBtID8gbS50ZXh0Q29udGVudC50cmltKCkgOiAnJywgdG9hc3Q6IHQgPyB0LnRleHRDb250ZW50LnRyaW0o
KSA6ICcnLCBxdWV1ZTogKGxpYi5xdWV1ZSB8fCBbXSkubWFwKCh4KSA9PiB4LmlkKS5qb2luKCcsJykgfTsKICB9KTsKICBhc3Nl
cnQuZXF1YWwoc2FpZC5xdWV1ZSwgJ3ZpZDA1YWJjZGVmJywgJ3RoZSBxdWV1ZSBvbiB0aGUgZGV2aWNlIGlzIHVudG91Y2hlZCBi
eSB0aGUgbGluaywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShzYWlkLnF1ZXVlKSk7CiAgYXNzZXJ0LmRvZXNOb3RNYXRjaChzYWlk
Lm1vZGVNc2cgKyAnICcgKyBzYWlkLnRvYXN0LCAvcmVwbGFjZWQgeW91cnMvaSwgJ25vdGhpbmcgd2FzIHJlcGxhY2VkLCBzbyBu
b3RoaW5nIHNheXMgaXQgd2FzLCBnb3QgJyArIEpTT04uc3RyaW5naWZ5KHNhaWQpKTsKCiAgY29uc3QgYWRkZWQgPSBhd2FpdCBw
LmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGIgPSBbLi4uZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnLnBsc2hhcmUtYmFu
bmVyIGJ1dHRvbicpXS5maW5kKChlKSA9PiAvXkFkZC9pLnRlc3QoKGUudGV4dENvbnRlbnQgfHwgJycpLnRyaW0oKSkpOwogICAg
aWYgKCFiKSByZXR1cm4gJ25vIGJ1dHRvbic7CiAgICBiLmNsaWNrKCk7CiAgICByZXR1cm4gJ2NsaWNrZWQnOwogIH0pOwogIGFz
c2VydC5lcXVhbChhZGRlZCwgJ2NsaWNrZWQnLCAndGhlIHNoYXJlIGJhbm5lciBzdGlsbCBvZmZlcnMgQWRkIHRvIG15IHF1ZXVl
Jyk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMjAwKTsKICBjb25zdCBhZnRlciA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4g
ewogICAgY29uc3QgbGliID0gSlNPTi5wYXJzZShsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtbGlicmFyeS52MScpIHx8ICd7fScp
OwogICAgcmV0dXJuIChsaWIucXVldWUgfHwgW10pLm1hcCgoeCkgPT4geC5pZCkuam9pbignLCcpOwogIH0pOwogIGFzc2VydC5l
cXVhbChhZnRlciwgJ3ZpZDA1YWJjZGVmLHZpZDAwYWJjZGVmLHZpZDAxYWJjZGVmJywgJ0FkZCB0byBteSBxdWV1ZSBzdGlsbCBh
cHBlbmRzIHRoZSBsaW5rXCdzIHZpZGVvcywgZ290ICcgKyBKU09OLnN0cmluZ2lmeShhZnRlcikpOwogIGNvbnNvbGUubG9nKCdQ
QVNTIGEgcXVldWUgbGluayB0aGF0IHJlcGxhY2VkIG5vdGhpbmcgc2F5cyBub3RoaW5nLCBhbmQgdGhlIHNoYXJlIGJhbm5lciBz
dGlsbCBhZGRzJyk7Cn0pOwo=
"""
ANCHOR = '  function say() {\n    var line = tr('
NEW = ('  function say() {\n'
       '    /* Round 16576 (w2): this notice was written for a handoff link, where the app empties the queue on the way in - but it\n'
       '       spoke on every ?q= share link too, saying the queue had been replaced while it still held the rows it had, and\n'
       '       offering an Alt+Z for a replacement that never happened. Measured at 390x844 with [vid05] on the device and a link\n'
       '       carrying two videos: the queue still read vid05 and the share banner was waiting for a tap. It speaks only when the\n'
       '       queue really is empty, and drops the snapshot otherwise so Alt+Z cannot "restore" a queue that was never lost. */\n'
       '    try {\n'
       '      var nowQ16576 = JSON.parse(localStorage.getItem(KEY) || "{}");\n'
       '      if (nowQ16576 && Array.isArray(nowQ16576.queue) && nowQ16576.queue.length) {\n'
       '        try { sessionStorage.removeItem(SNAP); } catch (eSnap16576) {}\n'
       '        return;\n'
       '      }\n'
       '    } catch (eNow16576) {}\n'
       '    var line = tr(')


def read(p):
    with io.open(os.path.join(ROOT, p), encoding='utf-8', newline='') as fh:
        return fh.read()


def write(p, t):
    with io.open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='') as fh:
        fh.write(t)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


base = os.environ.get('VP_BASE') or (sys.argv[1] if len(sys.argv) > 1 and re.fullmatch(r'[0-9a-f]{40}', sys.argv[1]) else run(['git', 'rev-parse', 'HEAD']).strip())
if os.environ.get('VP_BASE'):
    subprocess.run(['git', 'reset', '--hard', '--quiet', os.environ['VP_BASE']], cwd=ROOT, check=False)
page = run(['git', 'show', base + ':index.html'])
if 'Round 16576' in page:
    print('prep: the tree already carries the change')
else:
    if page.count(ANCHOR) != 1:
        sys.exit('prep: the handoff notice appears %d times' % page.count(ANCHOR))
    page = page.replace(ANCHOR, NEW, 1)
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
module = '/tmp/patch-module-16576.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete')
print('patch ' + module)
