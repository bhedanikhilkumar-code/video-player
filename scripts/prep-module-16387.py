#!/usr/bin/env python3
"""Round 16387 (w2, kit): the-bins-full-list-answer-says-what-to-do."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16387'
G = 'tests/round16387-the-bins-full-list-answer-says-what-to-do.browser.cjs'
PREP = 'scripts/prep-module-16387.py'
MARK = 'restoring a Watch later row into a full Watch later'
HUNKS = [('the refusal names the way out', '          if (b.list === "later" && lib.later.length >= LATER_CAP) { window.toastFail9064(T("Watch later is full (" + LATER_CAP + " videos).")); return; }', '          /* Round ROUNDNNN (lane w27): restoring a Watch later row into a full Watch later said "Watch later is full (50\n             videos)." and stopped - the same state the add paths answer with "Remove one first.", which is the only thing\n             the person can do about it. Measured with 50 in Watch later and a "Zebra gone" row in the bin: the row stayed,\n             the note named the cap and left the next step out. The sentence is the app\'s own, so no new words. */\n          if (b.list === "later" && lib.later.length >= LATER_CAP) { window.toastFail9064(T("Watch later is full (" + LATER_CAP + " videos). Remove one first.")); return; }')]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gUm91bmQgdzI3IChsYW5lIHcyNywgbGlicmFyeSBiaW4pOiB0aGUgcmVmdXNhbCBmb3IgYSBmdWxsIGxpc3Qgc2F5cyB3aGF0
IHRvIGRvIGFib3V0IGl0LgovLwovLyBNZWFzdXJlZCBvbiA3OThjOTA5Zjcgd2l0aCA1MCB2aWRlb3MgaW4gV2F0Y2ggbGF0ZXIg
YW5kIGEgIlplYnJhIGdvbmUiIHJvdyBpbiB0aGUgYmluOgovLwovLyAgIFJlc3RvcmUgICBsYXRlciBzdGF5cyA1MCwgdGhlIHJv
dyBzdGF5cyBpbiB0aGUgYmluCi8vICAgICAgICAgICAgIG5vdGU6ICJXYXRjaCBsYXRlciBpcyBmdWxsICg1MCB2aWRlb3MpLiIK
Ly8KLy8gVGhlIGFkZCBwYXRocyBhbnN3ZXIgdGhlIHNhbWUgc3RhdGUgd2l0aCAiUmVtb3ZlIG9uZSBmaXJzdC4iIC0gdGhlIG9u
ZSBzdGVwIHRoZSBwZXJzb24gY2FuIHRha2UgLSBhbmQgdGhlIGJpbiBsZWZ0IGl0Ci8vIG91dCwgc28gdGhlIHJvdyBzYXQgdGhl
cmUgd2l0aCBub3RoaW5nIHRvIGRvIG5leHQuIFRoZSBndWFyZCBob2xkcyB0aGUgYmluJ3MgYW5zd2VyIHRvIHRoZSBhcHAncyBv
d24gc2VudGVuY2UsIGFuZAovLyBjaGVja3MgdGhlIGNhc2UgdGhhdCB3b3JrcyBiZXNpZGUgaXQ6IG9uZSBwbGFjZSBmcmVlLCBh
bmQgdGhlIHJvdyBjb21lcyBiYWNrLgpjb25zdCBhc3NlcnQgPSByZXF1aXJlKCdub2RlOmFzc2VydC9zdHJpY3QnKTsKcmVxdWly
ZSgnLi9yb3VuZDUzOC1oYXJuZXNzLmNqcycpKGFzeW5jICh7IHAsIGJvb3QgfSkgPT4gewogIGNvbnN0IHZpZCA9IChwcmUsIGkp
ID0+IChwcmUgKyBpLnRvU3RyaW5nKDM2KSArICdhYmNkZWZnaGlqa2xtbm9wJykuc2xpY2UoMCwgMTEpOwogIGNvbnN0IGxhdGVy
T2YgPSAobikgPT4geyBjb25zdCBsID0gW107IGZvciAobGV0IGkgPSAwOyBpIDwgbjsgaSsrKSBsLnB1c2goeyBpZDogdmlkKCds
JywgaSksIHRpdGxlOiAnTGF0ZXIgJyArIGksIGR1cjogNjAwLCB0czogRGF0ZS5ub3coKSB9KTsgcmV0dXJuIGw7IH07CiAgY29u
c3Qgc2VlZCA9IGFzeW5jIChsYXRlckxlbikgPT4gewogICAgYXdhaXQgcC5ldmFsdWF0ZSgoeyBsYXRlckxlbiB9KSA9PiB7CiAg
ICAgIGxvY2FsU3RvcmFnZS5jbGVhcigpOwogICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtdG91ci52MScsICcxJyk7CiAg
ICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1sYW5nLW9mZmVyLnYxJywgJzEnKTsKICAgICAgbG9jYWxTdG9yYWdlLnNldEl0
ZW0oJ3ZwLXByZWZzLnYxJywgSlNPTi5zdHJpbmdpZnkoeyBsYW5nOiAnZW4nLCBsYW5nUGljazM2MDogdHJ1ZSwgbG93RnhIaW50
ZWQ6IHRydWUgfSkpOwogICAgICBjb25zdCBsYXRlciA9IFtdOwogICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxhdGVyTGVuOyBp
KyspIGxhdGVyLnB1c2goeyBpZDogKCdsJyArIGkudG9TdHJpbmcoMzYpICsgJ2FiY2RlZmdoaWprbG1ub3AnKS5zbGljZSgwLCAx
MSksIHRpdGxlOiAnTGF0ZXIgJyArIGksIGR1cjogNjAwLCB0czogRGF0ZS5ub3coKSB9KTsKICAgICAgY29uc3QgZmF2cyA9IFt7
IGlkOiAoJ2YxYWJjZGVmZ2hpamtsbW5vcCcpLnNsaWNlKDAsIDExKSwgdGl0bGU6ICdGYXYgbWFuZ28nLCBkdXI6IDYwMCB9XTsK
ICAgICAgY29uc3QgYmluID0gW3sgbGlzdDogJ2xhdGVyJywgaXRlbTogeyBpZDogKCd6MWFiY2RlZmdoaWprbG1ub3AnKS5zbGlj
ZSgwLCAxMSksIHRpdGxlOiAnWmVicmEgZ29uZScsIGR1cjogNjAwIH0sIGF0OiBEYXRlLm5vdygpIC0gMzYwMCAqIDEwMDAgfV07
CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNPTi5zdHJpbmdpZnkoeyBxdWV1ZTogW10sIGZh
dnMsIGxhdGVyLCBoaXN0OiBbXSwgcGxheWxpc3RzOiBbXSB9KSk7CiAgICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1iaW4u
djEnLCBKU09OLnN0cmluZ2lmeShiaW4pKTsKICAgIH0sIHsgbGF0ZXJMZW4gfSk7CiAgICBhd2FpdCBwLnJlbG9hZCh7IHdhaXRV
bnRpbDogJ2xvYWQnIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUsIG51
bGwsIHsgdGltZW91dDogMTIwMDAwIH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg5MDApOwogICAgYXdhaXQgcC5ldmFs
dWF0ZSgoKSA9PiB7IHRyeSB7IHdpbmRvdy52cEV4cGFuZFNlY3Rpb24oJ2xpYnJhcnknKTsgfSBjYXRjaCAoZSkge30gfSk7CiAg
ICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDQwMCk7CiAgICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgYiA9IGRvY3Vt
ZW50LmdldEVsZW1lbnRCeUlkKCdiaW5CdG4nKTsgaWYgKGIgJiYgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2JpblBhbmVsJyku
aGlkZGVuKSBiLmNsaWNrKCk7IH0pOwogICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg4MDApOwogIH07CiAgY29uc3Qgc3RhdGUg
PSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IHsKICAgIGNvbnN0IGRyYXduID0gKGVsKSA9PiB7IGNvbnN0IHIgPSBlbC5nZXRCb3Vu
ZGluZ0NsaWVudFJlY3QoKTsgcmV0dXJuIHIud2lkdGggPiAwICYmIHIuaGVpZ2h0ID4gMDsgfTsKICAgIGNvbnN0IHR4dCA9IChl
bCkgPT4gKGVsID8gKGVsLmlubmVyVGV4dCB8fCBlbC50ZXh0Q29udGVudCB8fCAnJykucmVwbGFjZSgvXHMrL2csICcgJykudHJp
bSgpIDogJycpOwogICAgY29uc3Qgbm90ZXMgPSBbXTsKICAgIGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJ2JvZHkgKicpLmZv
ckVhY2goKGVsKSA9PiB7CiAgICAgIGlmIChlbC5jaGlsZHJlbi5sZW5ndGgpIHJldHVybjsKICAgICAgY29uc3QgdCA9IHR4dChl
bCk7CiAgICAgIGlmICghdCB8fCB0Lmxlbmd0aCA+IDIwMCB8fCAhZHJhd24oZWwpKSByZXR1cm47CiAgICAgIGlmICgvV2F0Y2gg
bGF0ZXIgaXMgZnVsbHxSZXN0b3JlZC9pLnRlc3QodCkpIG5vdGVzLnB1c2godCk7CiAgICB9KTsKICAgIGNvbnN0IGxpYiA9ICgo
KSA9PiB7IHRyeSB7IGNvbnN0IGwgPSBKU09OLnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1saWJyYXJ5LnYxJykgfHwg
J3t9Jyk7IHJldHVybiB7IGxhdGVyOiAobC5sYXRlciB8fCBbXSkubGVuZ3RoIH07IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIHsgbGF0
ZXI6IC0xIH07IH0gfSkoKTsKICAgIHJldHVybiB7IG5vdGVzLCBsYXRlcjogbGliLmxhdGVyLCBiaW5Sb3dzOiBBcnJheS5mcm9t
KGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwoJyNiaW5MaXN0IC5iaW4tcm93JykpLmZpbHRlcihkcmF3bikubGVuZ3RoIH07CiAg
fSk7CiAgY29uc3QgcmVzdG9yZSA9IGFzeW5jICgpID0+IHsKICAgIGNvbnN0IHByZXNzZWQgPSBhd2FpdCBwLmV2YWx1YXRlKCgp
ID0+IHsKICAgICAgY29uc3QgZHJhd24gPSAoZWwpID0+IHsgY29uc3QgciA9IGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpOyBy
ZXR1cm4gci53aWR0aCA+IDAgJiYgci5oZWlnaHQgPiAwOyB9OwogICAgICBjb25zdCByb3cgPSBBcnJheS5mcm9tKGRvY3VtZW50
LnF1ZXJ5U2VsZWN0b3JBbGwoJyNiaW5MaXN0IC5iaW4tcm93JykpLmZpbHRlcihkcmF3bikuZmluZCgocikgPT4gL1plYnJhLy50
ZXN0KHIudGV4dENvbnRlbnQgfHwgJycpKTsKICAgICAgaWYgKCFyb3cpIHJldHVybiAnbm8gcm93JzsKICAgICAgY29uc3QgYiA9
IEFycmF5LmZyb20ocm93LnF1ZXJ5U2VsZWN0b3JBbGwoJ2J1dHRvbicpKS5maW5kKCh4KSA9PiAvcmVzdG9yZS9pLnRlc3QoeC5n
ZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnKSB8fCB4LnRleHRDb250ZW50IHx8ICcnKSk7CiAgICAgIGlmICghYikgcmV0dXJuICdu
byBjaGlwJzsKICAgICAgYi5jbGljaygpOwogICAgICByZXR1cm4gJ2NsaWNrZWQnOwogICAgfSk7CiAgICBhc3NlcnQuZXF1YWwo
cHJlc3NlZCwgJ2NsaWNrZWQnLCAndGhlIGJpbiBvZmZlcnMgUmVzdG9yZSBvbiB0aGUgcm93OiAnICsgcHJlc3NlZCk7CiAgICBs
ZXQgc2VlbiA9IG51bGw7CiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDIwOyBpKyspIHsKICAgICAgYXdhaXQgcC53YWl0Rm9yVGlt
ZW91dCgyNTApOwogICAgICBjb25zdCBzID0gYXdhaXQgc3RhdGUoKTsKICAgICAgaWYgKHMubm90ZXMubGVuZ3RoKSB7IHNlZW4g
PSBzOyBicmVhazsgfQogICAgfQogICAgcmV0dXJuIHNlZW4gfHwgKGF3YWl0IHN0YXRlKCkpOwogIH07CgogIC8vIEE6IFdhdGNo
IGxhdGVyIGlzIGZ1bGwgLSB0aGUgYW5zd2VyIG5hbWVzIHRoZSBjYXAgYW5kIHRoZSB3YXkgb3V0LCBhbmQgdGhlIHJvdyBzdGF5
cy4KICBhd2FpdCBzZWVkKDUwKTsKICBjb25zdCBhID0gYXdhaXQgcmVzdG9yZSgpOwogIGNvbnNvbGUubG9nKCdBIGZ1bGwgbGlz
dDogJyArIEpTT04uc3RyaW5naWZ5KGEpKTsKICBjb25zdCBub3RlQSA9IGEubm90ZXMuam9pbignIHwgJyk7CiAgYXNzZXJ0LmVx
dWFsKGEubGF0ZXIsIDUwLCAnbm90aGluZyB3ZW50IGluOiAnICsgSlNPTi5zdHJpbmdpZnkoYS5sYXRlcikpOwogIGFzc2VydC5l
cXVhbChhLmJpblJvd3MsIDEsICdhbmQgdGhlIHJvdyBpcyBzdGlsbCBpbiB0aGUgYmluOiAnICsgSlNPTi5zdHJpbmdpZnkoYS5i
aW5Sb3dzKSk7CiAgYXNzZXJ0Lm1hdGNoKG5vdGVBLCAvV2F0Y2ggbGF0ZXIgaXMgZnVsbCBcKDUwIHZpZGVvc1wpL2ksICd0aGUg
bm90ZSBuYW1lcyB0aGUgY2FwOiAnICsgSlNPTi5zdHJpbmdpZnkobm90ZUEpKTsKICBhc3NlcnQubWF0Y2gobm90ZUEsIC9SZW1v
dmUgb25lIGZpcnN0L2ksICdhbmQgc2F5cyB3aGF0IHRvIGRvIGFib3V0IGl0OiAnICsgSlNPTi5zdHJpbmdpZnkobm90ZUEpKTsK
CiAgLy8gQjogb25lIHBsYWNlIGZyZWUgLSB0aGUgcm93IGNvbWVzIGJhY2sgYW5kIHRoZSBub3RlIHNheXMgc28sIHdpdGggbm8g
Y2FwIGluIGl0LgogIGF3YWl0IHNlZWQoNDkpOwogIGNvbnN0IGIgPSBhd2FpdCByZXN0b3JlKCk7CiAgY29uc29sZS5sb2coJ0Ig
b25lIHBsYWNlIGZyZWU6ICcgKyBKU09OLnN0cmluZ2lmeShiKSk7CiAgY29uc3Qgbm90ZUIgPSBiLm5vdGVzLmpvaW4oJyB8ICcp
OwogIGFzc2VydC5lcXVhbChiLmxhdGVyLCA1MCwgJ3RoZSByb3cgd2VudCBpbnRvIFdhdGNoIGxhdGVyOiAnICsgSlNPTi5zdHJp
bmdpZnkoYi5sYXRlcikpOwogIGFzc2VydC5lcXVhbChiLmJpblJvd3MsIDAsICdhbmQgbGVmdCB0aGUgYmluOiAnICsgSlNPTi5z
dHJpbmdpZnkoYi5iaW5Sb3dzKSk7CiAgYXNzZXJ0LmVxdWFsKC9pcyBmdWxsL2kudGVzdChub3RlQiksIGZhbHNlLCAnbm90aGlu
ZyBpcyBmdWxsIGhlcmU6ICcgKyBKU09OLnN0cmluZ2lmeShub3RlQikpOwogIGFzc2VydC5tYXRjaChub3RlQiwgL1Jlc3RvcmVk
L2ksICdhbmQgdGhlIG5vdGUgc2F5cyBpdCBjYW1lIGJhY2s6ICcgKyBKU09OLnN0cmluZ2lmeShub3RlQikpOwp9KTsK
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
    print('prep: the-bins-full-list-answer-says-what-to-do (%s -> %s)' % (base1, cur))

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
