#!/usr/bin/env python3
"""Round 16379 (w2, kit): the-move-note-is-one-sentence."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16379'
G = 'tests/round16379-the-move-note-is-one-sentence.browser.cjs'
PREP = 'scripts/prep-module-16379.py'
MARK = 'stayedTxtW27'
HUNKS = [('the joined note keeps one separator', '      if (okLib7440_11 !== false) toastUndo(movedTxt9319 + (stayed7353 ? " - " + stayed7353 + " " + T("stayed - Watch later is full at " + LATER_CAP + ".") : ""), function () { restore(s); }, T("Restored the selection"));', '      /* Round ROUNDNNN (w2): the stayed clause was joined to a sentence that ends in a full stop - measured with\n         Watch later at 50 and four rows ticked, the note read "Nothing was moved. - 4 stayed - Watch later is full at\n         50." A full stop, then a dash, then the same dash again: the counts were right and the line read as a typo. The\n         joined note carries one separator, so the sentence ends where the note does. */\n      var stayedTxtW27 = stayed7353 ? " - " + stayed7353 + " " + T("stayed - Watch later is full at " + LATER_CAP + ".") : "";\n      if (okLib7440_11 !== false) toastUndo(stayedTxtW27 ? movedTxt9319.replace(/\\.\\s*$/, "") + stayedTxtW27 : movedTxt9319, function () { restore(s); }, T("Restored the selection"));')]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gUm91bmQgdzI3IChsYW5lIHcyNywgbGlicmFyeSBzZWxlY3QgcGFuZWwpOiB0aGUgbW92ZSBub3RlIGlzIG9uZSBzZW50ZW5j
ZSwgbm90IGEgZnVsbCBzdG9wIGFuZCBhIGRhc2guCi8vCi8vIE1lYXN1cmVkIG9uIDY5NjczM2Y3NyB3aXRoIFdhdGNoIGxhdGVy
IGF0IDUwIGFuZCBmb3VyIGZhdm91cml0ZXMgdGlja2VkIGluIHRoZSBzZWxlY3QgcGFuZWw6Ci8vCi8vICAgTW92ZSB0byB0aGUg
b3RoZXIgbGlzdCAgIGxhdGVyIHN0YXlzIDUwLCBmYXZzIHN0YXkgNAovLyAgICAgICAgICAgICAgICAgICAgICAgICAgICBub3Rl
OiAiTm90aGluZyB3YXMgbW92ZWQuIC0gNCBzdGF5ZWQgLSBXYXRjaCBsYXRlciBpcyBmdWxsIGF0IDUwLiIKLy8KLy8gVGhlIGNv
dW50cyBhcmUgcmlnaHQgYW5kIHRoZSBsaW5lIHJlYWRzIGFzIGEgdHlwbzogYSBmdWxsIHN0b3AsIGEgZGFzaCwgdGhlbiB0aGUg
c2FtZSBkYXNoIGFnYWluLiBUaGUgZ3VhcmQgaG9sZHMgdGhlCi8vIG5vdGUgdG8gb25lIHNlcGFyYXRvciBhbmQgdG8gdGhlIGNv
dW50cyBpdCBjYXJyaWVzLCBhbmQgY2hlY2tzIHRoZSBwbGFpbiBjYXNlcyBiZXNpZGUgaXQgLSBhIG1vdmUgdGhhdCB3b3JrZWQs
IGFuZCBhCi8vIG1vdmUgd2l0aCBub3RoaW5nIGxlZnQgb3Zlci4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQv
c3RyaWN0Jyk7CnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBjb25z
dCB2aWQgPSAocHJlLCBpKSA9PiAocHJlICsgaS50b1N0cmluZygzNikgKyAnYWJjZGVmZ2hpamtsbW5vcCcpLnNsaWNlKDAsIDEx
KTsKICBjb25zdCBmYXZzID0gWwogICAgeyBpZDogdmlkKCdmJywgMSksIHRpdGxlOiAnQWxwaGEgb25lJywgZHVyOiA2MDAgfSwK
ICAgIHsgaWQ6IHZpZCgnZicsIDIpLCB0aXRsZTogJ0JyYXZvIHR3bycsIGR1cjogNjAwIH0sCiAgICB7IGlkOiB2aWQoJ2YnLCAz
KSwgdGl0bGU6ICdDaGFybGllIHRocmVlJywgZHVyOiA2MDAgfSwKICAgIHsgaWQ6IHZpZCgnZicsIDQpLCB0aXRsZTogJ0RlbHRh
IGZvdXInLCBkdXI6IDYwMCB9CiAgXTsKICBjb25zdCBzZWVkID0gYXN5bmMgKGxhdGVyTGVuKSA9PiB7CiAgICBhd2FpdCBwLmV2
YWx1YXRlKCh7IGxhdGVyTGVuLCBmYXZzIH0pID0+IHsKICAgICAgbG9jYWxTdG9yYWdlLmNsZWFyKCk7CiAgICAgIGxvY2FsU3Rv
cmFnZS5zZXRJdGVtKCd2cC10b3VyLnYxJywgJzEnKTsKICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLWxhbmctb2ZmZXIu
djEnLCAnMScpOwogICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtcHJlZnMudjEnLCBKU09OLnN0cmluZ2lmeSh7IGxhbmc6
ICdlbicsIGxhbmdQaWNrMzYwOiB0cnVlLCBsb3dGeEhpbnRlZDogdHJ1ZSB9KSk7CiAgICAgIGNvbnN0IGxhdGVyID0gW107CiAg
ICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbGF0ZXJMZW47IGkrKykgbGF0ZXIucHVzaCh7IGlkOiAoJ2wnICsgaS50b1N0cmluZygz
NikgKyAnYWJjZGVmZ2hpamtsbW5vcCcpLnNsaWNlKDAsIDExKSwgdGl0bGU6ICdMYXRlciAnICsgaSwgZHVyOiA2MDAsIHRzOiBE
YXRlLm5vdygpIH0pOwogICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbGlicmFyeS52MScsIEpTT04uc3RyaW5naWZ5KHsg
cXVldWU6IFtdLCBmYXZzLCBsYXRlciwgaGlzdDogW10sIHBsYXlsaXN0czogW10gfSkpOwogICAgfSwgeyBsYXRlckxlbiwgZmF2
cyB9KTsKICAgIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnbG9hZCcgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JGdW5jdGlv
bigoKSA9PiB3aW5kb3cuX192cE1haW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiAxMjAwMDAgfSk7CiAgICBhd2FpdCBwLndhaXRG
b3JUaW1lb3V0KDkwMCk7CiAgICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgdHJ5IHsgd2luZG93LnZwRXhwYW5kU2VjdGlvbign
bGlicmFyeScpOyB9IGNhdGNoIChlKSB7fSB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNDAwKTsKICAgIGF3YWl0IHAu
ZXZhbHVhdGUoKCkgPT4geyBjb25zdCBiID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlbEJ0bicpOyBpZiAoYiAmJiBkb2N1
bWVudC5nZXRFbGVtZW50QnlJZCgnc2VsUGFuZWwnKS5oaWRkZW4pIGIuY2xpY2soKTsgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JU
aW1lb3V0KDYwMCk7CiAgICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlk
KCdzZWxBbGwnKTsgaWYgKGIpIGIuY2xpY2soKTsgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDUwMCk7CiAgfTsKICBj
b25zdCBzdGF0ZSA9ICgpID0+IHAuZXZhbHVhdGUoKCkgPT4gewogICAgY29uc3QgZHJhd24gPSAoZWwpID0+IHsgY29uc3QgciA9
IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpOyByZXR1cm4gci53aWR0aCA+IDAgJiYgci5oZWlnaHQgPiAwOyB9OwogICAgY29u
c3QgdHh0ID0gKGVsKSA9PiAoZWwgPyAoZWwuaW5uZXJUZXh0IHx8IGVsLnRleHRDb250ZW50IHx8ICcnKS5yZXBsYWNlKC9ccysv
ZywgJyAnKS50cmltKCkgOiAnJyk7CiAgICBjb25zdCBub3RlcyA9IEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFs
bCgnLnRvYXN0LFtyb2xlPXN0YXR1c10nKSkuZmlsdGVyKGRyYXduKS5tYXAodHh0KQogICAgICAuZmlsdGVyKCh0KSA9PiAvbW92
ZWR8c3RheWVkfFdhdGNoIGxhdGVyIGlzIGZ1bGwvaS50ZXN0KHQpCiAgICAgICAgJiYgIS9eTm8gdmlkZW8gaW4gV2F0Y2ggbGF0
ZXJ8XlNhdmVkIG9uIHRoaXMgZGV2aWNlfF5SZWNvdmVyeSB3YWl0c3xeTm90aGluZyBmaXRzfF5BZGQgdmlkZW9zIHRvIHRoZSBx
dWV1ZS9pLnRlc3QodCkpOwogICAgY29uc3QgbGliID0gKCgpID0+IHsgdHJ5IHsgY29uc3QgbCA9IEpTT04ucGFyc2UobG9jYWxT
dG9yYWdlLmdldEl0ZW0oJ3ZwLWxpYnJhcnkudjEnKSB8fCAne30nKTsgcmV0dXJuIHsgZmF2czogKGwuZmF2cyB8fCBbXSkubGVu
Z3RoLCBsYXRlcjogKGwubGF0ZXIgfHwgW10pLmxlbmd0aCB9OyB9IGNhdGNoIChlKSB7IHJldHVybiBudWxsOyB9IH0pKCk7CiAg
ICByZXR1cm4geyBub3RlcywgbGliLCBpbmZvOiB0eHQoZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlbEluZm8nKSkgfTsKICB9
KTsKICBjb25zdCBtb3ZlID0gYXN5bmMgKCkgPT4gewogICAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGNvbnN0IGIgPSBkb2N1
bWVudC5nZXRFbGVtZW50QnlJZCgnc2VsTW92ZScpOyBpZiAoYikgYi5jbGljaygpOyB9KTsKICAgIGxldCBzZWVuID0gbnVsbDsK
ICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNDA7IGkrKykgewogICAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDI1MCk7CiAgICAg
IGNvbnN0IHMgPSBhd2FpdCBzdGF0ZSgpOwogICAgICBpZiAocy5ub3Rlcy5sZW5ndGgpIHsgc2VlbiA9IHM7IGJyZWFrOyB9CiAg
ICB9CiAgICByZXR1cm4gc2VlbiB8fCAoYXdhaXQgc3RhdGUoKSk7CiAgfTsKCiAgLy8gQTogV2F0Y2ggbGF0ZXIgaXMgZnVsbCAt
IG5vdGhpbmcgbW92ZWQsIGZvdXIgc3RheWVkLiBPbmUgc2VwYXJhdG9yLCBhbmQgdGhlIGNvdW50cyBhcmUgdGhlIHN0YXRlLgog
IGF3YWl0IHNlZWQoNTApOwogIGNvbnN0IGEgPSBhd2FpdCBtb3ZlKCk7CiAgY29uc29sZS5sb2coJ0EgV2F0Y2ggbGF0ZXIgZnVs
bDogJyArIEpTT04uc3RyaW5naWZ5KGEpKTsKICBjb25zdCBub3RlQSA9IGEubm90ZXMuam9pbignIHwgJyk7CiAgYXNzZXJ0LmVx
dWFsKGEubGliLmxhdGVyLCA1MCwgJ1dhdGNoIGxhdGVyIGlzIHN0aWxsIGZ1bGw6ICcgKyBKU09OLnN0cmluZ2lmeShhLmxpYikp
OwogIGFzc2VydC5lcXVhbChhLmxpYi5mYXZzLCA0LCAnYW5kIHRoZSBmb3VyIGFyZSBzdGlsbCBpbiBGYXZvdXJpdGVzOiAnICsg
SlNPTi5zdHJpbmdpZnkoYS5saWIpKTsKICBhc3NlcnQubWF0Y2gobm90ZUEsIC80IHN0YXllZC9pLCAndGhlIG5vdGUgY291bnRz
IHRoZSBmb3VyIHRoYXQgc3RheWVkOiAnICsgSlNPTi5zdHJpbmdpZnkobm90ZUEpKTsKICBhc3NlcnQuZXF1YWwoL1wuXHMqLS8u
dGVzdChub3RlQSksIGZhbHNlLAogICAgJ3RoZSBub3RlIGRvZXMgbm90IHB1dCBhIGZ1bGwgc3RvcCBpbiBmcm9udCBvZiBpdHMg
b3duIGRhc2g6ICcgKyBKU09OLnN0cmluZ2lmeShub3RlQSkpOwoKICAvLyBCOiB0aHJlZSBmaXQgLSB0aGUgbm90ZSBzYXlzIGhv
dyBtYW55IG1vdmVkIGFuZCBob3cgbWFueSBzdGF5ZWQsIHdpdGggdGhlIHNhbWUgc2luZ2xlIHNlcGFyYXRvci4KICBhd2FpdCBz
ZWVkKDQ3KTsKICBjb25zdCBiID0gYXdhaXQgbW92ZSgpOwogIGNvbnNvbGUubG9nKCdCIHRocmVlIGZpdDogJyArIEpTT04uc3Ry
aW5naWZ5KGIpKTsKICBjb25zdCBub3RlQiA9IGIubm90ZXMuam9pbignIHwgJyk7CiAgYXNzZXJ0LmVxdWFsKGIubGliLmxhdGVy
LCA1MCwgJ3RocmVlIHdlbnQgaW50byBXYXRjaCBsYXRlcjogJyArIEpTT04uc3RyaW5naWZ5KGIubGliKSk7CiAgYXNzZXJ0LmVx
dWFsKGIubGliLmZhdnMsIDEsICdhbmQgb25lIHN0YXllZCBpbiBGYXZvdXJpdGVzOiAnICsgSlNPTi5zdHJpbmdpZnkoYi5saWIp
KTsKICBhc3NlcnQubWF0Y2gobm90ZUIsIC9Nb3ZlZCAzL2ksICd0aGUgbm90ZSBjb3VudHMgdGhlIHRocmVlIHRoYXQgbW92ZWQ6
ICcgKyBKU09OLnN0cmluZ2lmeShub3RlQikpOwogIGFzc2VydC5tYXRjaChub3RlQiwgLzEgc3RheWVkL2ksICdhbmQgdGhlIG9u
ZSB0aGF0IHN0YXllZDogJyArIEpTT04uc3RyaW5naWZ5KG5vdGVCKSk7CiAgYXNzZXJ0LmVxdWFsKC9cLlxzKi0vLnRlc3Qobm90
ZUIpLCBmYWxzZSwKICAgICd3aXRoIG9uZSBzZXBhcmF0b3IgdG9vOiAnICsgSlNPTi5zdHJpbmdpZnkobm90ZUIpKTsKCiAgLy8g
QzogZXZlcnl0aGluZyBmaXRzIC0gbm8gc3RheWVkIGNsYXVzZSBhdCBhbGwuCiAgYXdhaXQgc2VlZCgwKTsKICBjb25zdCBjID0g
YXdhaXQgbW92ZSgpOwogIGNvbnNvbGUubG9nKCdDIGFsbCBmb3VyIGZpdDogJyArIEpTT04uc3RyaW5naWZ5KGMpKTsKICBjb25z
dCBub3RlQyA9IGMubm90ZXMuam9pbignIHwgJyk7CiAgYXNzZXJ0LmVxdWFsKGMubGliLmxhdGVyLCA0LCAnYWxsIGZvdXIgbW92
ZWQ6ICcgKyBKU09OLnN0cmluZ2lmeShjLmxpYikpOwogIGFzc2VydC5tYXRjaChub3RlQywgL01vdmVkIDQvaSwgJ3RoZSBub3Rl
IGNvdW50cyB0aGVtOiAnICsgSlNPTi5zdHJpbmdpZnkobm90ZUMpKTsKICBhc3NlcnQuZXF1YWwoL3N0YXllZC9pLnRlc3Qobm90
ZUMpLCBmYWxzZSwgJ2FuZCBzYXlzIG5vdGhpbmcgYWJvdXQgc3RheWluZzogJyArIEpTT04uc3RyaW5naWZ5KG5vdGVDKSk7CiAg
Y29uc29sZS5sb2coJ1BBU1MgdGhlLW1vdmUtbm90ZS1pcy1vbmUtc2VudGVuY2U6IHRoZSBzdGF5ZWQgY2xhdXNlIGpvaW5zIHRo
ZSBub3RlIHdpdGggb25lIHNlcGFyYXRvciAtICJOb3RoaW5nIHdhcyBtb3ZlZCAtIDQgc3RheWVkIC0gV2F0Y2ggbGF0ZXIgaXMg
ZnVsbCBhdCA1MC4iIC0gYW5kIGEgbW92ZSB3aXRoIG5vdGhpbmcgbGVmdCBvdmVyIGlzIHVuY2hhbmdlZCcpOwp9KTsK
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
    print('prep: the-move-note-is-one-sentence (%s -> %s)' % (base1, cur))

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
