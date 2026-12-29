#!/usr/bin/env python3
"""Round 16305 (w2): Clear this day leaves the rows the history size set aside."""
import base64
import hashlib
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16305'
G = 'tests/round16305-clear-this-day-leaves-the-rows-the-size-set-aside.browser.cjs'
PREP = 'scripts/prep-module-16305.py'
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gUm91bmQgMTYzMDUgKHcyKTogdGhlIGhpc3Rvcnkgc2l6ZSBzZXRzIHJvd3MgYXNpZGUsIGFuZCB0aGUgbGlzdCBzYXlzICJ0
aGUgd2hvbGUgbGlzdCB3YXMgY2xlYXJlZCIgd2hlbiBhIHNhdmUgbGVhdmVzIGl0Ci8vIGVtcHR5LiBNZWFzdXJlZCBvbiB0aGUg
YmFzZSBhdCAzOTB4ODQ0IHdpdGggYSBzaXplIG9mIDIwLCAyMCByb3dzIHNhdmVkIHRvZGF5IGFuZCA1IHNhdmVkIHRocmVlIGRh
eXMgYWdvOiB0aGUgbGlzdCBkcmV3IHRoZQovLyAyMCBhbmQgaGVsZCB0aGUgNSBiYWNrLCB0aGUgVG9kYXkgaGVhZGluZydzIG93
biBDbGVhciB0aGlzIGRheSBjaGlwIGNhcnJpZWQgb25seSB0aG9zZSAyMCBpZHMgLSBhbmQgdGhlIHByZXNzIHRvb2sgYWxsIDI1
LgovLyBUaGUgc3RvcmUgd2VudCAyNSAtPiAwLCAiRGF5IHJlbW92ZWQgZnJvbSBoaXN0b3J5LiIgc2FpZCBzbyBvdmVyIGZpdmUg
ZGF5cyB0aGF0IHdlcmUgbmV2ZXIgYXNrZWQgZm9yLCBhbmQgdGhlIHVuZG8gcHV0IGJhY2sKLy8gb25seSB0aGUgMjAgdGhlIGxp
c3QgaGFkIGRyYXduLiBSb3VuZCAxNjI3OCByZXBhaXJlZCB0aGUgc2FtZSByZWFkaW5nIGZvciBDbGVhciB0b2RheSBieSBzYXlp
bmcgc28gZm9yIHRoZSBsZW5ndGggb2YgaXRzIG93bgovLyBzYXZlOyB0aGlzIGNoaXAgbmV2ZXIgZGlkLgovLwovLyBUaGUgcGlu
IGNhcnJpZXMgdGhlIGZpeCdzIG93biBwcm9taXNlIGFuZCB0aGUgbmVpZ2hib3VyIGl0IGJyb2tlOiBDbGVhciB0aGlzIGRheSB0
YWtlcyBpdHMgb3duIGRheSBhbmQgbGVhdmVzIHRoZSByb3dzIHRoZQovLyBzaXplIHNldCBhc2lkZSB3aGVyZSB0aGV5IGFyZSAo
dGhlIG9sZGVyIHJvd3MgY29tZSBiYWNrIG9uIHRoZSBuZXh0IG9wZW4sIHVuZGVyIHRoZWlyIG93biBkYXRlKSwgYW5kIENsZWFy
IGV2ZXJ5dGhpbmcgc3RpbGwKLy8gZW1wdGllcyB0aGUgc3RvcmUgb2YgZXZlcnkgcm93LCB0aGUgb25lcyB0aGUgbGlzdCBuZXZl
ciBkcmV3IGluY2x1ZGVkIChyb3VuZCAxNjI4NSdzIHByb21pc2UsIGhlbGQgaGVyZSBzbyB0aGUgZmxhZyB0aGlzIGZpeAovLyBz
ZXRzIGNhbm5vdCBxdWlldGx5IHR1cm4gQ2xlYXIgZXZlcnl0aGluZyBpbnRvIGEgcGFydGlhbCBjbGVhcikuCi8vIEdVQVJELUJV
REdFVDogMTEwIHMgLSBtZWFzdXJlZCA4NSBzIGFsb25lIG9uIHRoaXMgYm94OiBvbmUgYm9vdCwgb25lIENsZWFyIHRoaXMgZGF5
IHByZXNzLCBvbmUgcmVsb2FkLCBvbmUgQ2xlYXIKLy8gZXZlcnl0aGluZyBwcmVzcyAodGhlIHR3byBwcmVzc2VzIGFyZSB3YWl0
ZWQgb3V0LCBub3QgcG9sbGVkKS4KY29uc3QgYXNzZXJ0ID0gcmVxdWlyZSgnbm9kZTphc3NlcnQvc3RyaWN0Jyk7CnJlcXVpcmUo
Jy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBib290IH0pID0+IHsKICBjb25zdCBEQVkgPSAyNCAqIDYwICog
NjAgKiAxMDAwOwogIGNvbnN0IG5vdyA9IERhdGUubm93KCk7CiAgY29uc3Qgcm93cyA9IFtdOwogIGZvciAobGV0IGkgPSAwOyBp
IDwgMjA7IGkrKykgcm93cy5wdXNoKHsgaWQ6ICd0b2QnICsgU3RyaW5nKGkpLnBhZFN0YXJ0KDgsICcwJyksIHRpdGxlOiAnVG9k
YXkgJyArIGksIHRzOiBub3cgLSBpICogMTAwMCwgZG9uZTogaSA8IDMsIGR1cjogMTAwIH0pOwogIGZvciAobGV0IGkgPSAwOyBp
IDwgNTsgaSsrKSByb3dzLnB1c2goeyBpZDogJ29sZCcgKyBTdHJpbmcoaSkucGFkU3RhcnQoOCwgJzAnKSwgdGl0bGU6ICdPbGRl
ciAnICsgaSwgdHM6IG5vdyAtIDMgKiBEQVkgLSBpICogMTAwMCwgZG9uZTogdHJ1ZSwgZHVyOiAxMDAgfSk7CiAgY29uc3Qgc2Vl
ZCA9ICgpID0+IHAuZXZhbHVhdGUoKHIpID0+IHsKICAgIGxvY2FsU3RvcmFnZS5zZXRJdGVtKCd2cC1saWJyYXJ5LnYxJywgSlNP
Ti5zdHJpbmdpZnkoeyBoaXN0OiByLCBmYXZzOiBbXSwgcXVldWU6IFtdLCBsYXRlcjogW10gfSkpOwogICAgY29uc3QgayA9ICd2
cC1wcmVmcy52MSc7CiAgICBjb25zdCB2ID0gSlNPTi5wYXJzZShsb2NhbFN0b3JhZ2UuZ2V0SXRlbShrKSB8fCAne30nKTsKICAg
IHYuaGlzdENhcCA9IDIwOyB2LmxhbmcgPSAnZW4nOyB2LmxhbmdQaWNrMzYwID0gdHJ1ZTsgdi5sb3dGeEhpbnRlZCA9IHRydWU7
CiAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbShrLCBKU09OLnN0cmluZ2lmeSh2KSk7CiAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgn
dnAtdG91ci52MScsICcxJyk7CiAgfSwgcm93cyk7CiAgY29uc3Qgc3RvcmUgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+IHsKICAg
IGxldCBoID0gW107CiAgICB0cnkgeyBoID0gSlNPTi5wYXJzZShsb2NhbFN0b3JhZ2UuZ2V0SXRlbSgndnAtbGlicmFyeS52MScp
IHx8ICd7fScpLmhpc3QgfHwgW107IH0gY2F0Y2ggKGUpIHt9CiAgICByZXR1cm4gaC5tYXAoKHgpID0+IHguaWQpOwogIH0pOwog
IGNvbnN0IGxpc3QgPSAoKSA9PiBwLmV2YWx1YXRlKCgpID0+ICh7CiAgICBkcmF3bjogWy4uLmRvY3VtZW50LnF1ZXJ5U2VsZWN0
b3JBbGwoJyNoaXN0TGlzdCAubGliLWl0ZW0nKV0ubWFwKChsaSkgPT4gbGkuZ2V0QXR0cmlidXRlKCdkYXRhLXZpZCcpKSwKICAg
IGhlYWRpbmdzOiBbLi4uZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbCgnI2hpc3RMaXN0IC5oaXN0LWRheScpXS5tYXAoKGgpID0+
IHsKICAgICAgY29uc3Qgc3AgPSBoLnF1ZXJ5U2VsZWN0b3IoJ3NwYW4nKTsKICAgICAgY29uc3QgeCA9IGgucXVlcnlTZWxlY3Rv
cignLmhpc3QtZGF5LXgnKTsKICAgICAgcmV0dXJuIHsgbGFiZWw6IHNwID8gKHNwLnRleHRDb250ZW50IHx8ICcnKS50cmltKCkg
OiAnJywgaWRzOiB4ICYmIHguX2lkcyA/IHguX2lkcy5zbGljZSgpIDogW10gfTsKICAgIH0pLAogICAgc2FpZDogKGRvY3VtZW50
LmdldEVsZW1lbnRCeUlkKCdsaWJMaXN0TXNnJykgfHwge30pLnRleHRDb250ZW50IHx8ICcnCiAgfSkpOwogIGNvbnN0IHRvZGF5
SWRzID0gcm93cy5maWx0ZXIoKHIpID0+IHIuaWQuaW5kZXhPZigndG9kJykgPT09IDApLm1hcCgocikgPT4gci5pZCk7CiAgY29u
c3Qgb2xkZXJJZHMgPSByb3dzLmZpbHRlcigocikgPT4gci5pZC5pbmRleE9mKCdvbGQnKSA9PT0gMCkubWFwKChyKSA9PiByLmlk
KTsKCiAgYXdhaXQgc2VlZCgpOwogIGF3YWl0IGJvb3QoKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDI1MDApOwoKICAvLyBw
cmVtaXNlOiB0aGUgc2l6ZSBob2xkcyA1IHJvd3MgYmFjaywgc28gdGhlIG9uZSBoZWFkaW5nJ3MgY2hpcCBpcyB0aGF0IGRheSdz
IDIwIGlkcyBhbmQgbm90IHRoZSBzdG9yZSdzIDI1CiAgY29uc3QgYmVmb3JlID0gYXdhaXQgbGlzdCgpOwogIGFzc2VydC5kZWVw
RXF1YWwoYXdhaXQgc3RvcmUoKSwgdG9kYXlJZHMuY29uY2F0KG9sZGVySWRzKSwgJ3ByZW1pc2U6IHRoZSBzdG9yZSBob2xkcyAy
NSBoaXN0b3J5IHJvd3MnKTsKICBhc3NlcnQuZXF1YWwoYmVmb3JlLmRyYXduLmxlbmd0aCwgMjAsICdwcmVtaXNlOiB0aGUgbGlz
dCBkcmV3IDIwIG9mIHRoZW0sIGl0IGRyZXcgJyArIGJlZm9yZS5kcmF3bi5sZW5ndGgpOwogIGFzc2VydC5lcXVhbChiZWZvcmUu
aGVhZGluZ3MubGVuZ3RoLCAxLCAncHJlbWlzZTogdGhlIDIwIGRyYXduIHJvd3MgYXJlIG9uZSBkYXksIHRoZSBsaXN0IGRyZXcg
JyArIGJlZm9yZS5oZWFkaW5ncy5sZW5ndGggKyAnIGhlYWRpbmcocyknKTsKICBhc3NlcnQuZXF1YWwoYmVmb3JlLmhlYWRpbmdz
WzBdLmxhYmVsLCAnVG9kYXknLCAncHJlbWlzZTogdGhhdCBkYXkgaXMgVG9kYXksIHRoZSBoZWFkaW5nIHNhaWQgIicgKyBiZWZv
cmUuaGVhZGluZ3NbMF0ubGFiZWwgKyAnIicpOwogIGFzc2VydC5kZWVwRXF1YWwoYmVmb3JlLmhlYWRpbmdzWzBdLmlkcywgdG9k
YXlJZHMsICdwcmVtaXNlOiB0aGUgVG9kYXkgY2hpcCBjYXJyaWVzIHRoZSAyMCBpZHMgdGhlIGxpc3QgZHJldycpOwoKICAvLyB0
aGUgcHJvbWlzZTogQ2xlYXIgdGhpcyBkYXkgdGFrZXMgaXRzIG93biBkYXksIGFuZCB0aGUgcm93cyB0aGUgc2l6ZSBzZXQgYXNp
ZGUgc3RheSBpbiB0aGUgc3RvcmUKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgY29uc3QgYiA9IGRvY3VtZW50LnF1ZXJ5U2Vs
ZWN0b3IoJyNoaXN0TGlzdCAuaGlzdC1kYXkgLmhpc3QtZGF5LXgnKTsgaWYgKGIpIGIuY2xpY2soKTsgfSk7CiAgYXdhaXQgcC53
YWl0Rm9yVGltZW91dCgxODAwKTsKICBjb25zdCBrZXB0ID0gYXdhaXQgc3RvcmUoKTsKICBhc3NlcnQuZGVlcEVxdWFsKGtlcHQs
IG9sZGVySWRzLAogICAgJ0NsZWFyIHRoaXMgZGF5IHRha2VzIG9ubHkgaXRzIG93biBkYXk6IHRoZSBzdG9yZSBrZXB0ICcgKyBr
ZXB0Lmxlbmd0aCArICcgcm93KHMpICgnICsga2VwdC5qb2luKCcsJykgKyAnKSwgYW5kIHRoZSA1IHJvd3MgdGhlIHNpemUgc2V0
IGFzaWRlIHdlcmUgdGhlIG9uZXMgdG8ga2VlcCcpOwogIGNvbnN0IGFmdGVyID0gYXdhaXQgbGlzdCgpOwogIGFzc2VydC5kZWVw
RXF1YWwoYWZ0ZXIuZHJhd24uc2xpY2UoKS5zb3J0KCksIG9sZGVySWRzLnNsaWNlKCkuc29ydCgpLAogICAgJ2FuZCB0aGUgbGlz
dCBkcmV3IHRoZSA1IHJvd3MgdGhlIHNpemUgaGFkIHNldCBhc2lkZSwgaXQgZHJldyAnICsgYWZ0ZXIuZHJhd24ubGVuZ3RoICsg
JyByb3cocykgKCcgKyBhZnRlci5kcmF3bi5qb2luKCcsJykgKyAnKScpOwogIGFzc2VydC5lcXVhbChhZnRlci5oZWFkaW5ncy5s
ZW5ndGgsIDEsICd0aGUgZml2ZSBhcmUgb25lIGRheSwgdGhlIGxpc3QgZHJldyAnICsgYWZ0ZXIuaGVhZGluZ3MubGVuZ3RoICsg
JyBoZWFkaW5nKHMpJyk7CiAgYXNzZXJ0Lm5vdEVxdWFsKGFmdGVyLmhlYWRpbmdzWzBdLmxhYmVsLCAnVG9kYXknLCAnYW5kIHRo
YXQgZGF5IGlzIG5vdCBUb2RheSwgdGhlIGhlYWRpbmcgc2FpZCAiJyArIGFmdGVyLmhlYWRpbmdzWzBdLmxhYmVsICsgJyInKTsK
CiAgLy8gYW5kIHRoZSBvbGRlciByb3dzIGFyZSBub3QgbG9zdDogdGhlIG5leHQgb3BlbiBkcmF3cyB0aGVtLCB1bmRlciB0aGVp
ciBvd24gZGF0ZSByYXRoZXIgdGhhbiB1bmRlciBUb2RheQogIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVu
dGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgyNTAwKTsKICBjb25zdCByZW9wZW5lZCA9IGF3YWl0IGxpc3Qo
KTsKICBhc3NlcnQuZGVlcEVxdWFsKGF3YWl0IHN0b3JlKCksIG9sZGVySWRzLCAndGhlIHJvd3MgdGhlIHNpemUgc2V0IGFzaWRl
IGFyZSBzdGlsbCB0aGVyZSBhZnRlciB0aGUgcHJlc3MgYW5kIGEgcmVsb2FkJyk7CiAgYXNzZXJ0LmRlZXBFcXVhbChyZW9wZW5l
ZC5kcmF3bi5zbGljZSgpLnNvcnQoKSwgb2xkZXJJZHMuc2xpY2UoKS5zb3J0KCksCiAgICAnYW5kIHRoZSBuZXh0IG9wZW4gZHJh
d3MgdGhlbSwgaXQgZHJldyAnICsgcmVvcGVuZWQuZHJhd24ubGVuZ3RoICsgJyByb3cocyknKTsKICBhc3NlcnQuZXF1YWwocmVv
cGVuZWQuaGVhZGluZ3MubGVuZ3RoLCAxLCAndGhlIGZpdmUgYXJlIG9uZSBkYXksIHRoZSBsaXN0IGRyZXcgJyArIHJlb3BlbmVk
LmhlYWRpbmdzLmxlbmd0aCArICcgaGVhZGluZyhzKScpOwogIGFzc2VydC5ub3RFcXVhbChyZW9wZW5lZC5oZWFkaW5nc1swXS5s
YWJlbCwgJ1RvZGF5JywgJ2FuZCB0aGF0IGRheSBpcyBub3QgVG9kYXksIHRoZSBoZWFkaW5nIHNhaWQgIicgKyByZW9wZW5lZC5o
ZWFkaW5nc1swXS5sYWJlbCArICciJyk7CgogIC8vIHRoZSBuZWlnaGJvdXI6IENsZWFyIGV2ZXJ5dGhpbmcgc3RpbGwgdGFrZXMg
ZXZlcnkgcm93LCBpbmNsdWRpbmcgdGhlIG9uZXMgdGhpcyBsaXN0IG5ldmVyIGRyZXcKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+
IHsgY29uc3QgYiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjbGVhckhpc3RCdG4nKTsgaWYgKGIpIGIuY2xpY2soKTsgfSk7
CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOwogIGNvbnN0IHNhaWQgPSBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAg
IGNvbnN0IGJnID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwQXNrQmcnKTsKICAgIGlmICghYmcpIHJldHVybiAnbm8gZGlh
bG9nJzsKICAgIGNvbnN0IGIgPSBbLi4uYmcucXVlcnlTZWxlY3RvckFsbCgnYnV0dG9uJyldLmZpbmQoKHgpID0+IC9eKENsZWFy
fOCkueCkn+CkvuCkj+CkgikkL2kudGVzdCgoeC50ZXh0Q29udGVudCB8fCAnJykudHJpbSgpKSk7CiAgICBpZiAoIWIpIHJldHVy
biAnbm8gY29uZmlybSBidXR0b24nOwogICAgYi5jbGljaygpOwogICAgcmV0dXJuIChiLnRleHRDb250ZW50IHx8ICcnKS50cmlt
KCk7CiAgfSk7CiAgYXNzZXJ0Lm5vdEVxdWFsKHNhaWQsICdubyBkaWFsb2cnLCAncHJlbWlzZTogQ2xlYXIgZXZlcnl0aGluZyBh
c2tzIGZpcnN0LCBhbmQgdGhlIGRpYWxvZyB3YXMgbm90IHRoZXJlJyk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxNTAwKTsK
ICBjb25zdCBlbXB0aWVkID0gYXdhaXQgc3RvcmUoKTsKICBhc3NlcnQuZXF1YWwoZW1wdGllZC5sZW5ndGgsIDAsICdDbGVhciBl
dmVyeXRoaW5nIHN0aWxsIGVtcHRpZXMgdGhlIHN0b3JlLCBpdCBrZXB0ICcgKyBlbXB0aWVkLmxlbmd0aCArICcgcm93KHMpICgn
ICsgZW1wdGllZC5qb2luKCcsJykgKyAnKScpOwoKICBjb25zb2xlLmxvZygnUEFTUyBDbGVhciB0aGlzIGRheSB0YWtlcyBpdHMg
b3duIDIwIGFuZCBsZWF2ZXMgdGhlIDUgcm93cyB0aGUgc2l6ZSBzZXQgYXNpZGUgaW4gdGhlIHN0b3JlLCB0aGUgbmV4dCBvcGVu
IGRyYXdzIHRoZW0gdW5kZXIgdGhlaXIgb3duIGRhdGUsIGFuZCBDbGVhciBldmVyeXRoaW5nIHN0aWxsIGVtcHRpZXMgdGhlIHN0
b3JlJyk7Cn0pOwo=
"""


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as fh:
        return fh.read()


def write(p, t):
    with open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(t)


def run(args):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=True).stdout


def relink(old):
    named = set(re.findall(r'app-[1-5]\.[0-9a-f]{10}\.js', read('index.html')))
    for f in sorted(os.listdir(ROOT)):
        if re.fullmatch(r'app-[1-5]\.[0-9a-f]{10}\.js', f) and f not in named and f != old:
            os.remove(os.path.join(ROOT, f))
    subprocess.run(['node', 'scripts/vp-relink.cjs', old], cwd=ROOT, check=True, capture_output=True)
    return A1.search(read('index.html')).group(0)


base = os.environ.get('VP_BASE') or (ARG if re.fullmatch(r'[0-9a-f]{40}', ARG) else '') or run(['git', 'rev-parse', 'HEAD']).strip()
base1 = A1.search(run(['git', 'show', base + ':index.html'])).group(0)

cur1 = A1.search(read('index.html')).group(0)
if 'Round %s (w2)' % N in read(cur1):
    print('prep: the tree already carries the change')
else:
    # the base bundle's own bytes, every run, so a re-apply writes the same thing whatever the tree holds
    s1 = run(['git', 'show', base + ':' + base1])
    old = '    var okLib7437_6 = saveLib(); renderLib();\n'
    if s1.count(old) != 1:
        sys.exit('prep: the day chip save anchor appears %d times' % s1.count(old))
    new = ('    /* Round %s (w2): the history size sets rows aside - a size of 20 over a store of 25 draws the newest 20 and\n'
           '       holds 5 back - and an emptied list is saveLib\'s own signal for "the whole list was cleared". Measured at\n'
           '       390x844 with 20 rows saved today and 5 three days old: this chip carried only the 20 ids of its own heading,\n'
           '       the store went 25 -> 0, "Day removed from history." said so over five days nobody asked for, and the undo put\n'
           '       back only the 20 the list had drawn. Round 16278 repaired the same reading for Clear today by saying so for\n'
           '       the length of its own save; this chip says it too, so the rows the size set aside stay where they are. Clear\n'
           '       everything sets nothing and still empties the store. */\n'
           '    var setAside16305 = false;\n'
           '    if (!lib.hist.length) {\n'
           '      var raw16305 = null; try { raw16305 = localStorage.getItem(LIB_KEY); } catch (e16305) {}\n'
           '      if (raw16305) { try { var st16305 = JSON.parse(raw16305); setAside16305 = !!(st16305 && st16305.hist && st16305.hist.length); } catch (e16305b) {} }\n'
           '    }\n'
           '    if (setAside16305) window.__vpKeepSetAside395 = true;\n'
           '    var okLib7437_6 = saveLib();\n'
           '    window.__vpKeepSetAside395 = false;\n'
           '    renderLib();\n') % N
    s1 = s1.replace(old, new, 1)
    write(base1, s1)
    subprocess.run(['node', '--check', os.path.join(ROOT, base1)], cwd=ROOT, check=True)
    cur1 = relink(base1)
    print('prep: the day chip keeps the rows the size set aside (%s -> %s)' % (base1, cur1))

write(G, base64.b64decode(''.join(GUARD_B64.split())).decode())
subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

FILES = ['index.html', 'package.json', cur1, 'scripts/bundles.manifest', G, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
mod = open(os.path.join(ROOT, module)).read()
try:
    theirs = subprocess.run(['git', 'show', 'origin/main:' + base1], cwd=ROOT, capture_output=True, check=True).stdout
    h = hashlib.sha256(theirs).hexdigest()
    pat = re.compile(r'^WHOLEFILE_(\d+) = "%s [0-9a-f]+ absent"$' % re.escape(base1), re.M)
    if pat.search(mod):
        mod = pat.sub(lambda m: 'WHOLEFILE_%s = "%s %s absent"' % (m.group(1), base1, h), mod, count=1)
except subprocess.CalledProcessError:
    pass
open(os.path.join(ROOT, module), 'w').write(mod)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)
