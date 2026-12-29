#!/usr/bin/env python3
"""Round 16371 (w2, kit): select-all-takes-the-rows-the-search-shows."""
import base64
import hashlib
import io
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
ARG = sys.argv[1] if len(sys.argv) > 1 else ''
N = '16371'
G = 'tests/round16371-select-all-takes-the-rows-the-search-shows.browser.cjs'
PREP = 'scripts/prep-module-16371.py'
MARK = 'labelW27'
HUNKS = [('the label names the shown rows', '    "Select videos": ["वीडियो चुनें", "વીડિયો પસંદ કરો"],', '    "Select videos": ["वीडियो चुनें", "વીડિયો પસંદ કરો"],\n    "Select all ({n} shown)": ["सभी चुनें ({n} दिख रहे)", "બધા પસંદ કરો ({n} દેખાય છે)"],'), ('the chip counts the shown rows', '        li.style.position = "relative"; li.insertBefore(c, li.firstChild);\n      });\n    }', '        li.style.position = "relative"; li.insertBefore(c, li.firstChild);\n      });\n      /* Round ROUNDNNN (lane w27): with a search on, Select all ticked every row in the list - measured with "alpha" in\n         the search box, one row drawn and four in Favourites, the chip ticked four and the panel said "4 selected", and\n         Remove then took the three the person could not see. The chip says what it will take while a search is on, and\n         the count follows the rows it actually ticked. With no search the label and the behaviour are what they were. */\n      labelW27();\n    }\n    function labelW27() {\n      try {\n        var qW27 = (document.getElementById("libSearch") || {}).value || "";\n        var shownW27 = 0;\n        ul().querySelectorAll("li[data-vid]").forEach(function (li) { var r = li.getBoundingClientRect(); if (r.height > 0 && r.width > 0) shownW27++; });\n        allB.textContent = qW27.trim() ? T("Select all ({n} shown)").replace("{n}", shownW27) : T("Select all");\n      } catch (eW27lab) {}\n    }\n    /* the search hides rows without rebuilding them, so decorate() is not called when it changes - the chip\'s label is\n       brought up to date on the box\'s own input, after the list has had time to paint. */\n    try {\n      var sqW27 = document.getElementById("libSearch");\n      if (sqW27) sqW27.addEventListener("input", function () {\n        [0, 120, 400, 900].forEach(function (ms) { setTimeout(function () { labelW27(); }, ms); });\n      });\n    } catch (eW27sq) {}'), ('the chip takes the shown rows', '    allB.addEventListener("click", function () { ul().querySelectorAll("li[data-vid]").forEach(function (li) { chosen[li.getAttribute("data-vid")] = true; }); decorate(); count(); });', '    allB.addEventListener("click", function () {\n      /* Round ROUNDNNN (lane w27): the chip took every row in the list whatever the search was showing, so a person who\n         filtered to one row and pressed it got four ticked and four removed. It takes the rows the list is drawing while\n         a search is on, and every row when it is not - which is what the chip\'s own label says in each state. */\n      var qW27a = (document.getElementById("libSearch") || {}).value || "";\n      var shownOnlyW27 = !!qW27a.trim();\n      ul().querySelectorAll("li[data-vid]").forEach(function (li) {\n        if (shownOnlyW27) { var rW27 = li.getBoundingClientRect(); if (!(rW27.height > 0 && rW27.width > 0)) return; }\n        chosen[li.getAttribute("data-vid")] = true;\n      });\n      decorate(); count();\n    });')]
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')
GUARD_B64 = """
Ly8gUm91bmQgdzI3IChsYW5lIHcyNywgbGlicmFyeSBzZWxlY3QgcGFuZWwpOiBTZWxlY3QgYWxsIHRha2VzIHRoZSByb3dzIHRo
ZSBzZWFyY2ggaXMgc2hvd2luZy4KLy8KLy8gTWVhc3VyZWQgb24gYTM2NzY2YTcwIHdpdGggZm91ciBmYXZvdXJpdGVzLCB0aGUg
c2VsZWN0IHBhbmVsIG9wZW4gYW5kICJhbHBoYSIgaW4gdGhlIHNlYXJjaCBib3ggLSBvbmUgcm93IGRyYXduOgovLwovLyAgIFNl
bGVjdCBhbGwgICBwYW5lbCAiNCBzZWxlY3RlZCIsIGZvdXIgYm94ZXMgdGlja2VkLCBvbmUgcm93IG9uIHNjcmVlbgovLyAgIFJl
bW92ZSAgICAgICBhbGwgZm91ciBmYXZvdXJpdGVzIHdlbnQ7IHRoZSBwZXJzb24gaGFkIHNlZW4gb25lCi8vCi8vIFRoZSBjaGlw
IHRvb2sgZXZlcnkgcm93IGluIHRoZSBsaXN0IHdoYXRldmVyIHRoZSBzZWFyY2ggd2FzIHNob3dpbmcsIHdoaWxlIHRoZSBwYW5l
bCdzIG93biBjb2RlIHNheXMgaXQgdGFrZXMgIndoYXQKLy8gdGhlIGN1cnJlbnQgZmlsdGVyIHNob3dzIi4gVGhlIGd1YXJkIGhv
bGRzIHRoZSBjaGlwIHRvIHRoZSByb3dzIG9uIHNjcmVlbiB3aGlsZSBhIHNlYXJjaCBpcyBvbiwgYW5kIHRvIHRoZSB3aG9sZSBs
aXN0Ci8vIHdoZW4gaXQgaXMgbm90LCBhbmQgY2hlY2tzIHRoYXQgUmVtb3ZlIHRha2VzIGV4YWN0bHkgd2hhdCB0aGUgY291bnQg
bmFtZWQuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpyZXF1aXJlKCcuL3JvdW5kNTM4LWhh
cm5lc3MuY2pzJykoYXN5bmMgKHsgcCwgYm9vdCB9KSA9PiB7CiAgY29uc3QgdmlkID0gKHByZSwgaSkgPT4gKHByZSArIGkudG9T
dHJpbmcoMzYpICsgJ2FiY2RlZmdoaWprbG1ub3AnKS5zbGljZSgwLCAxMSk7CiAgY29uc3QgZmF2cyA9IFsKICAgIHsgaWQ6IHZp
ZCgnZicsIDEpLCB0aXRsZTogJ0FscGhhIG9uZScsIGR1cjogNjAwIH0sCiAgICB7IGlkOiB2aWQoJ2YnLCAyKSwgdGl0bGU6ICdC
cmF2byB0d28nLCBkdXI6IDYwMCB9LAogICAgeyBpZDogdmlkKCdmJywgMyksIHRpdGxlOiAnQ2hhcmxpZSB0aHJlZScsIGR1cjog
NjAwIH0sCiAgICB7IGlkOiB2aWQoJ2YnLCA0KSwgdGl0bGU6ICdEZWx0YSBmb3VyJywgZHVyOiA2MDAgfQogIF07CiAgY29uc3Qg
c2VlZCA9IGFzeW5jICgpID0+IHsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKHsgZmF2cyB9KSA9PiB7CiAgICAgIGxvY2FsU3RvcmFn
ZS5jbGVhcigpOwogICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtdG91ci52MScsICcxJyk7CiAgICAgIGxvY2FsU3RvcmFn
ZS5zZXRJdGVtKCd2cC1sYW5nLW9mZmVyLnYxJywgJzEnKTsKICAgICAgbG9jYWxTdG9yYWdlLnNldEl0ZW0oJ3ZwLXByZWZzLnYx
JywgSlNPTi5zdHJpbmdpZnkoeyBsYW5nOiAnZW4nLCBsYW5nUGljazM2MDogdHJ1ZSwgbG93RnhIaW50ZWQ6IHRydWUgfSkpOwog
ICAgICBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbGlicmFyeS52MScsIEpTT04uc3RyaW5naWZ5KHsgcXVldWU6IFtdLCBmYXZz
LCBsYXRlcjogW10sIGhpc3Q6IFtdLCBwbGF5bGlzdHM6IFtdIH0pKTsKICAgIH0sIHsgZmF2cyB9KTsKICAgIGF3YWl0IHAucmVs
b2FkKHsgd2FpdFVudGlsOiAnbG9hZCcgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JGdW5jdGlvbigoKSA9PiB3aW5kb3cuX192cE1h
aW5PazMyNSwgbnVsbCwgeyB0aW1lb3V0OiAxMjAwMDAgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDkwMCk7CiAgICBh
d2FpdCBwLmV2YWx1YXRlKCgpID0+IHsgdHJ5IHsgd2luZG93LnZwRXhwYW5kU2VjdGlvbignbGlicmFyeScpOyB9IGNhdGNoIChl
KSB7fSB9KTsKICAgIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoNDAwKTsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25z
dCBiID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlbEJ0bicpOyBpZiAoYiAmJiBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgn
c2VsUGFuZWwnKS5oaWRkZW4pIGIuY2xpY2soKTsgfSk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDYwMCk7CiAgfTsKICBj
b25zdCB0eXBlID0gYXN5bmMgKHcpID0+IHsKICAgIGF3YWl0IHAuZXZhbHVhdGUoKHYpID0+IHsgY29uc3QgYiA9IGRvY3VtZW50
LmdldEVsZW1lbnRCeUlkKCdsaWJTZWFyY2gnKTsgYi52YWx1ZSA9IHY7IGIuZGlzcGF0Y2hFdmVudChuZXcgRXZlbnQoJ2lucHV0
JywgeyBidWJibGVzOiB0cnVlIH0pKTsgfSwgdyk7CiAgICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDE2MDApOwogIH07CiAgY29u
c3Qgc2NyZWVuID0gKCkgPT4gcC5ldmFsdWF0ZSgoKSA9PiB7CiAgICBjb25zdCBkcmF3biA9IChlbCkgPT4geyBjb25zdCByID0g
ZWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7IHJldHVybiByLndpZHRoID4gMCAmJiByLmhlaWdodCA+IDA7IH07CiAgICBjb25z
dCB0eHQgPSAoZWwpID0+IChlbCA/IChlbC5pbm5lclRleHQgfHwgZWwudGV4dENvbnRlbnQgfHwgJycpLnJlcGxhY2UoL1xzKy9n
LCAnICcpLnRyaW0oKSA6ICcnKTsKICAgIGNvbnN0IHJvd3MgPSBBcnJheS5mcm9tKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGwo
JyNmYXZMaXN0IGxpLmxpYi1pdGVtJykpLmZpbHRlcihkcmF3bikKICAgICAgLm1hcCgobGkpID0+ICh7IHQ6IHR4dChsaSkuc2xp
Y2UoMCwgMTgpLCBvbjogISFsaS5xdWVyeVNlbGVjdG9yKCdpbnB1dC5zZWwtY2I6Y2hlY2tlZCcpIH0pKTsKICAgIGNvbnN0IGJv
eGVzID0gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsKCcjZmF2TGlzdCBpbnB1dC5zZWwtY2InKSk7CiAgICBj
b25zdCBpbmZvID0gdHh0KGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzZWxJbmZvJykpOwogICAgY29uc3QgbSA9IC9eKFxkKykg
c2VsZWN0ZWQkLy5leGVjKGluZm8pOwogICAgcmV0dXJuIHsKICAgICAgcm93cywgdGlja2VkOiBib3hlcy5maWx0ZXIoKGMpID0+
IGMuY2hlY2tlZCkubGVuZ3RoLCBzYWlkOiBtID8gTnVtYmVyKG1bMV0pIDogbnVsbCwgaW5mbywKICAgICAgY2hpcDogdHh0KGRv
Y3VtZW50LmdldEVsZW1lbnRCeUlkKCdzZWxBbGwnKSksCiAgICAgIGxlZnQ6ICgoKSA9PiB7IHRyeSB7IGNvbnN0IGwgPSBKU09O
LnBhcnNlKGxvY2FsU3RvcmFnZS5nZXRJdGVtKCd2cC1saWJyYXJ5LnYxJykgfHwgJ3t9Jyk7IHJldHVybiAobC5mYXZzIHx8IFtd
KS5sZW5ndGg7IH0gY2F0Y2ggKGUpIHsgcmV0dXJuIC0xOyB9IH0pKCkKICAgIH07CiAgfSk7CiAgY29uc3QgcHJlc3NBbGwgPSBh
c3luYyAoKSA9PiB7IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBjb25zdCBiID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Nl
bEFsbCcpOyBpZiAoYikgYi5jbGljaygpOyB9KTsgYXdhaXQgcC53YWl0Rm9yVGltZW91dCg3MDApOyByZXR1cm4gc2NyZWVuKCk7
IH07CgogIC8vIEE6IGEgc2VhcmNoIHNob3dzIG9uZSByb3cuIFNlbGVjdCBhbGwgdGFrZXMgdGhhdCBvbmUsIHNheXMgc28sIGFu
ZCBSZW1vdmUgdGFrZXMgb25lLgogIGF3YWl0IHNlZWQoKTsKICBhd2FpdCB0eXBlKCdhbHBoYScpOwogIGNvbnN0IGEwID0gYXdh
aXQgc2NyZWVuKCk7CiAgY29uc29sZS5sb2coJ0EgdGhlIHNlYXJjaDogJyArIEpTT04uc3RyaW5naWZ5KGEwKSk7CiAgYXNzZXJ0
LmVxdWFsKGEwLnJvd3MubGVuZ3RoLCAxLCAndGhlIHNlYXJjaCBkcmF3cyBvbmUgcm93OiAnICsgSlNPTi5zdHJpbmdpZnkoYTAu
cm93cykpOwogIGFzc2VydC5tYXRjaChhMC5jaGlwLCAvXCgxIHNob3duXCkvaSwgJ3RoZSBjaGlwIHNheXMgd2hhdCBpdCB3aWxs
IHRha2Ugd2hpbGUgYSBzZWFyY2ggaXMgb246ICcgKyBKU09OLnN0cmluZ2lmeShhMC5jaGlwKSk7CiAgY29uc3QgYSA9IGF3YWl0
IHByZXNzQWxsKCk7CiAgY29uc29sZS5sb2coJ0EgU2VsZWN0IGFsbDogJyArIEpTT04uc3RyaW5naWZ5KGEpKTsKICBhc3NlcnQu
ZXF1YWwoYS5zYWlkLCAxLCAnb25lIHJvdyBpcyBzZWxlY3RlZCwgdGhlIG9uZSBvbiBzY3JlZW46ICcgKyBKU09OLnN0cmluZ2lm
eShhLmluZm8pKTsKICBhc3NlcnQuZXF1YWwoYS50aWNrZWQsIDEsICdhbmQgb25lIGJveCBpcyB0aWNrZWQ6ICcgKyBKU09OLnN0
cmluZ2lmeShhLnRpY2tlZCkpOwogIGFzc2VydC5lcXVhbChhLnJvd3MuZmlsdGVyKChyKSA9PiByLm9uKS5sZW5ndGgsIDEsICd0
aGUgZHJhd24gcm93IGlzIHRoZSB0aWNrZWQgb25lOiAnICsgSlNPTi5zdHJpbmdpZnkoYS5yb3dzKSk7CiAgYXdhaXQgcC5ldmFs
dWF0ZSgoKSA9PiB7IGNvbnN0IGIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc2VsUmVtb3ZlJyk7IGlmIChiKSBiLmNsaWNr
KCk7IH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTUwMCk7CiAgY29uc3QgYTIgPSBhd2FpdCBzY3JlZW4oKTsKICBjb25z
b2xlLmxvZygnQSBhZnRlciBSZW1vdmU6ICcgKyBKU09OLnN0cmluZ2lmeSh7IGxlZnQ6IGEyLmxlZnQsIHJvd3M6IGEyLnJvd3Mu
bGVuZ3RoIH0pKTsKICBhc3NlcnQuZXF1YWwoYTIubGVmdCwgMywgJ1JlbW92ZSB0b29rIHRoZSBvbmUgdGhlIGNvdW50IG5hbWVk
LCBub3QgdGhlIGZvdXIgaW4gdGhlIGxpc3Q6ICcgKyBKU09OLnN0cmluZ2lmeShhMi5sZWZ0KSk7CgogIC8vIEI6IG5vIHNlYXJj
aCAtIHRoZSBjaGlwIGtlZXBzIGl0cyBwbGFpbiBsYWJlbCBhbmQgdGFrZXMgdGhlIHdob2xlIGxpc3QuCiAgYXdhaXQgc2VlZCgp
OwogIGNvbnN0IGIwID0gYXdhaXQgc2NyZWVuKCk7CiAgY29uc29sZS5sb2coJ0Igbm8gc2VhcmNoOiAnICsgSlNPTi5zdHJpbmdp
ZnkoYjApKTsKICBhc3NlcnQuZXF1YWwoYjAuY2hpcCwgJ1NlbGVjdCBhbGwnLCAnd2l0aCBub3RoaW5nIGZpbHRlcmluZywgdGhl
IGNoaXAgc2F5cyBTZWxlY3QgYWxsOiAnICsgSlNPTi5zdHJpbmdpZnkoYjAuY2hpcCkpOwogIGNvbnN0IGIgPSBhd2FpdCBwcmVz
c0FsbCgpOwogIGNvbnNvbGUubG9nKCdCIFNlbGVjdCBhbGw6ICcgKyBKU09OLnN0cmluZ2lmeShiKSk7CiAgYXNzZXJ0LmVxdWFs
KGIuc2FpZCwgNCwgJ2ZvdXIgYXJlIHNlbGVjdGVkOiAnICsgSlNPTi5zdHJpbmdpZnkoYi5pbmZvKSk7CiAgYXNzZXJ0LmVxdWFs
KGIudGlja2VkLCA0LCAnYW5kIGZvdXIgYm94ZXMgYXJlIHRpY2tlZDogJyArIEpTT04uc3RyaW5naWZ5KGIudGlja2VkKSk7CiAg
YXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiB7IGNvbnN0IGIyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlbFJlbW92ZScpOyBp
ZiAoYjIpIGIyLmNsaWNrKCk7IH0pOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTUwMCk7CiAgY29uc3QgYjIgPSBhd2FpdCBz
Y3JlZW4oKTsKICBjb25zb2xlLmxvZygnQiBhZnRlciBSZW1vdmU6ICcgKyBKU09OLnN0cmluZ2lmeSh7IGxlZnQ6IGIyLmxlZnQg
fSkpOwogIGFzc2VydC5lcXVhbChiMi5sZWZ0LCAwLCAnYW5kIFJlbW92ZSB0YWtlcyBhbGwgZm91cjogJyArIEpTT04uc3RyaW5n
aWZ5KGIyLmxlZnQpKTsKICBjb25zb2xlLmxvZygnUEFTUyBzZWxlY3QtYWxsLXRha2VzLXRoZS1yb3dzLXRoZS1zZWFyY2gtc2hv
d3M6IHdpdGggYSBzZWFyY2ggb24gdGhlIGNoaXAgbmFtZXMgYW5kIHRha2VzIHRoZSBvbmUgc2hvd24gcm93LCBhbmQgd2l0aCBu
b25lIGl0IHRha2VzIGFsbCBmb3VyJyk7Cn0pOwo=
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
    print('prep: select-all-takes-the-rows-the-search-shows (%s -> %s)' % (base1, cur))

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
