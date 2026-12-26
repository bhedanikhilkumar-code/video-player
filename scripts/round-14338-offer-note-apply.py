#!/usr/bin/env python3
"""Round 14338 (w9-notes): an offer note cut by an answer is not read back without its chip, and a plain note still comes back.

Round 14281 made the note an answer cuts come back. That exposed this: an offer note (the shape Low-end mode, battery saver
and Data saver use - a sentence plus a "Turn on" chip classed vp-offer) came back as the sentence alone, because the chip
hands itself back through _displaced and fires again later. Measured on 98d1fb14: the offer sentence came back with
chip=false, so a person reads an offer with nothing to press and then reads it again when it re-fires.

Two changes in the toast component: an offer note is not restored at all (its chip's hand-back is what brings it back), and
a note restored onto a free line paints its captured words when the held nodes were repainted while it was set aside.
"""
import base64
import hashlib
import io
import os
import re

N = '14338'
GUARD = 'tests/round14338-an-offer-note-is-not-read-without-its-chip.browser.cjs'
GUARD_B64 = 'Ly8gUm91bmQgMTQzMzggKHc5LW5vdGVzKTogYSBub3RlIHRoYXQgY2FycmllZCBhbiBvZmZlciBjaGlwIGlzIG5ldmVyIHJlYWQgYmFjayB3aXRob3V0IGl0LCBhbmQgYSBwbGFpbiBub3RlIHN0aWxsIGNvbWVzIGJhY2suCi8vCi8vIFJvdW5kIDE0MjgxIG1hZGUgdGhlIG5vdGUgYW4gYW5zd2VyIGN1dHMgY29tZSBiYWNrLCB3b3JkcyBhbmQgYWxsLiBUaGF0IGV4cG9zZWQgdGhpczogYW4gb2ZmZXIgbm90ZSAodGhlIHNoYXBlIHRoZSBhcHAgdXNlcwovLyBmb3IgTG93LWVuZCBtb2RlLCBiYXR0ZXJ5IHNhdmVyIGFuZCBEYXRhIHNhdmVyIC0gYSBzZW50ZW5jZSBwbHVzIGEgIlR1cm4gb24iIGNoaXAgY2xhc3NlZCB2cC1vZmZlcikgY2FtZSBiYWNrIGFzIHRoZQovLyBzZW50ZW5jZSBhbG9uZS4gTWVhc3VyZWQgb24gOThkMWZiMTQ6IFsiQWRkZWQgdG8gZmF2b3VyaXRlczogU3R1YiB2aWRlbyIsIvCfj4YgQmFkZ2UgdW5sb2NrZWQ6IEZpcnN0IHdhdGNoIiwiVGhpcyBwaG9uZSBtYXkKLy8gcnVuIHNtb290aGVyIGluIExvdy1lbmQgbW9kZSAobGlnaHRlciBlZmZlY3RzKS5UdXJuIG9uIl0gd2l0aCBubyBjaGlwIG9uIHRoZSBsYXN0IGxpbmUgLSB0aGUgcGVyc29uIHJlYWRzIGFuIG9mZmVyIHdpdGgKLy8gbm90aGluZyB0byBwcmVzcywgYW5kIHRoZSBjaGlwJ3Mgb3duIF9kaXNwbGFjZWQgaGFkIGFscmVhZHkgaGFuZGVkIHRoZSBvZmZlciBiYWNrLCBzbyB0aGUgc2FtZSBzZW50ZW5jZSBhcnJpdmVzIGFnYWluCi8vIHdpdGggaXRzIGNoaXAgb24gdGhlIG5leHQgdmlzaXQuIEFuIG9mZmVyIG5vdGUgaXMgbm90IHJlc3RvcmVkIG5vdzsgdGhlIGNoaXAncyBoYW5kLWJhY2sgaXMgd2hhdCBicmluZ3MgaXQgYmFjay4KLy8KLy8gVHdvIHBoYXNlcyBpbiBvbmUgZ3VhcmQsIGJlY2F1c2UgZml4aW5nIG9uZSB3aXRob3V0IGJyZWFraW5nIHRoZSBvdGhlciBpcyB0aGUgd2hvbGUgcG9pbnQ6IHRoZSBvZmZlciBub3RlIG11c3Qgbm90IGNvbWUKLy8gYmFjayBhcyBiYXJlIHdvcmRzLCBhbmQgdGhlIHBsYWluIHBhc3NpdmUgbm90ZSBtdXN0IHN0aWxsIGNvbWUgYmFjayB3aXRoIGl0cyB3b3JkcyAodGhlIHJvdW5kMTAwNDUgY2FzZSkuCmNvbnN0IGFzc2VydCA9IHJlcXVpcmUoJ25vZGU6YXNzZXJ0L3N0cmljdCcpOwpjb25zdCBzdHViID0gcmVxdWlyZSgnLi95dC1zdHViOTg4Ni5janMnKTsKCmNvbnN0IE9GRkVSID0gJ1RoaXMgcGhvbmUgbWF5IHJ1biBzbW9vdGhlciBpbiBMb3ctZW5kIG1vZGUgKGxpZ2h0ZXIgZWZmZWN0cykuJzsKY29uc3QgUEFTU0lWRSA9ICdBIHBhc3NpdmUgbm90ZSB0aGF0IGlzIGhvbGRpbmcgdGhlIGxpbmUuJzsKCnJlcXVpcmUoJy4vcm91bmQ1MzgtaGFybmVzcy5janMnKShhc3luYyAoeyBwLCBjLCBib290LCBvcGVuU291cmNlLCBlcnJvcnMgfSkgPT4gewogIGNvbnN0IHNlZW4gPSBbXTsKICBjb25zdCB3YXRjaCA9IGFzeW5jIChtcykgPT4gewogICAgY29uc3QgZW5kID0gRGF0ZS5ub3coKSArIG1zOwogICAgd2hpbGUgKERhdGUubm93KCkgPCBlbmQpIHsKICAgICAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgyNTApOwogICAgICBjb25zdCBzdCA9IGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gewogICAgICAgIGNvbnN0IHQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndnBUb2FzdCcpOwogICAgICAgIHJldHVybiB7CiAgICAgICAgICB0ZXh0OiB0ID8gKHQudGV4dENvbnRlbnQgfHwgJycpLnJlcGxhY2UoL1xzKy9nLCAnICcpLnRyaW0oKSA6ICcnLAogICAgICAgICAgY2hpcDogISEodCAmJiB0LnF1ZXJ5U2VsZWN0b3IoJy52cC1vZmZlcicpKQogICAgICAgIH07CiAgICAgIH0pOwogICAgICBjb25zdCBrZXkgPSBzdC50ZXh0LnNsaWNlKDAsIDcwKSArICd8Y2hpcD0nICsgc3QuY2hpcDsKICAgICAgaWYgKHNlZW5bc2Vlbi5sZW5ndGggLSAxXSAhPT0ga2V5KSBzZWVuLnB1c2goa2V5KTsKICAgIH0KICB9OwoKICBhd2FpdCBib290KCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMjAwKTsKICBhd2FpdCBvcGVuU291cmNlKCk7CiAgYXdhaXQgcC53YWl0Rm9yVGltZW91dCgxMjAwKTsKICBhd2FpdCBzdHViLm1vdW50KHAsIGMsICdkUXc0dzlXZ1hjUScpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMjUwMCk7CgogIC8vIHBoYXNlIDE6IGFuIG9mZmVyIG5vdGUsIGN1dCBieSBhbiBhbnN3ZXIKICBjb25zdCBtYWRlID0gYXdhaXQgcC5ldmFsdWF0ZShhc3luYyAob2ZmZXIpID0+IHsKICAgIHdpbmRvdy50b2FzdChvZmZlciwgMTIwMDAsIHsgbm93OiB0cnVlIH0pOwogICAgYXdhaXQgbmV3IFByb21pc2UoKHIpID0+IHNldFRpbWVvdXQociwgMjUwKSk7CiAgICBjb25zdCB0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3ZwVG9hc3QnKTsKICAgIGNvbnN0IGIgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTsKICAgIGIudHlwZSA9ICdidXR0b24nOyBiLmNsYXNzTmFtZSA9ICdjaGlwIHZwLXVuZG8gdnAtb2ZmZXInOyBiLnRleHRDb250ZW50ID0gJ1R1cm4gb24nOwogICAgd2luZG93Ll9fZGlzcGxhY2VkMTQzMzggPSAwOwogICAgYi5fZGlzcGxhY2VkID0gZnVuY3Rpb24gKCkgeyB3aW5kb3cuX19kaXNwbGFjZWQxNDMzOCsrOyB9OwogICAgdC5hcHBlbmRDaGlsZChiKTsKICAgIHJldHVybiB7IHRleHQ6ICh0LnRleHRDb250ZW50IHx8ICcnKS5yZXBsYWNlKC9ccysvZywgJyAnKS50cmltKCksIGNoaXA6ICEhdC5xdWVyeVNlbGVjdG9yKCcudnAtb2ZmZXInKSB9OwogIH0sIE9GRkVSKTsKICBhc3NlcnQub2sobWFkZS5jaGlwLCAndGhlIG9mZmVyIG5vdGUgd2VudCB1cCB3aXRoIGl0cyBjaGlwOiAnICsgSlNPTi5zdHJpbmdpZnkobWFkZSkpOwogIGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4geyBkb2N1bWVudC5ib2R5LmZvY3VzKCk7IGlmIChkb2N1bWVudC5hY3RpdmVFbGVtZW50LmJsdXIpIGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQuYmx1cigpOyB9KTsKICBhd2FpdCBwLmtleWJvYXJkLnByZXNzKCdoJyk7CiAgYXdhaXQgd2F0Y2goNzAwMCk7CiAgY29uc3Qgb2ZmZXJCYWNrID0gc2Vlbi5maWx0ZXIoKHMpID0+IHMuaW5kZXhPZihPRkZFUi5zbGljZSgwLCAzMCkpID49IDApOwogIGNvbnN0IG9mZmVyQmFja0JhcmUgPSBvZmZlckJhY2suZmlsdGVyKChzKSA9PiAvY2hpcD1mYWxzZSQvLnRlc3QocykpOwogIGNvbnNvbGUubG9nKCdvZmZlciBwaGFzZSBzZWVuOiAnICsgSlNPTi5zdHJpbmdpZnkoc2VlbikpOwogIGFzc2VydC5lcXVhbChvZmZlckJhY2tCYXJlLmxlbmd0aCwgMCwgJ3RoZSBvZmZlciBzZW50ZW5jZSBuZXZlciBjb21lcyBiYWNrIHdpdGhvdXQgaXRzIGNoaXA6ICcgKyBKU09OLnN0cmluZ2lmeShzZWVuKSk7CiAgYXNzZXJ0LmVxdWFsKGF3YWl0IHAuZXZhbHVhdGUoKCkgPT4gd2luZG93Ll9fZGlzcGxhY2VkMTQzMzggfHwgMCksIDEsICdhbmQgdGhlIGNoaXAgd2FzIGhhbmRlZCBiYWNrIHRvIHRoZSBhcHAsIHdoaWNoIGlzIHdoYXQgcmUtb2ZmZXJzIGl0IHdpdGggdGhlIGNoaXAnKTsKCiAgLy8gcGhhc2UgMjogYSBwbGFpbiBwYXNzaXZlIG5vdGUgbXVzdCBzdGlsbCBjb21lIGJhY2sgd2l0aCBpdHMgd29yZHMKICBzZWVuLmxlbmd0aCA9IDA7CiAgYXdhaXQgcC5ldmFsdWF0ZSgoKSA9PiBsb2NhbFN0b3JhZ2Uuc2V0SXRlbSgndnAtbGlicmFyeS52MScsIEpTT04uc3RyaW5naWZ5KHsgaGlzdDogW10sIGZhdnM6IFtdLCBsYXRlcjogW10sIHF1ZXVlOiBbXSB9KSkpOwogIGF3YWl0IHAucmVsb2FkKHsgd2FpdFVudGlsOiAnZG9tY29udGVudGxvYWRlZCcgfSk7CiAgYXdhaXQgcC53YWl0Rm9yRnVuY3Rpb24oKCkgPT4gd2luZG93Ll9fdnBNYWluT2szMjUgPT09IHRydWUpOwogIGF3YWl0IHAud2FpdEZvclRpbWVvdXQoMTAwMCk7CiAgYXdhaXQgc3R1Yi5tb3VudChwLCBjLCAnZFF3NHc5V2dYY1EnKTsKICBhd2FpdCBwLndhaXRGb3JUaW1lb3V0KDIwMDApOwogIC8vIHRoZSBmaXJzdCBwYWdlIGxlZnQgdGhlIHZpZGVvIGEgZmF2b3VyaXRlLCBzbyB0aGlzIHBhZ2UncyBIIHdvdWxkIHJlbW92ZSBpdCBhbmQgY2FycnkgYSBsaXZlIFVuZG8sIHdoaWNoIGlzIG5ldmVyIGN1dDsKICAvLyB0aGUgbGlicmFyeSBpcyBjbGVhcmVkIGJlZm9yZSB0aGlzIHBoYXNlIHNvIHRoZSBhbnN3ZXIgaXMgdGhlIHNhbWUga2luZCBvZiBhbnN3ZXIgYXMgcGhhc2UgMSdzCiAgYXdhaXQgcC5ldmFsdWF0ZShhc3luYyAocGFzc2l2ZSkgPT4gewogICAgd2luZG93LnRvYXN0KHBhc3NpdmUsIDQwMDAsIHsgbm93OiB0cnVlIH0pOwogICAgYXdhaXQgbmV3IFByb21pc2UoKHIpID0+IHNldFRpbWVvdXQociwgMjUwKSk7CiAgfSwgUEFTU0lWRSk7CiAgLy8gdGhlIHNhbWUgc2V0LWFzaWRlIHBhdGggdGhlIGZhdm91cml0ZSBrZXkgdGFrZXMsIGRyaXZlbiBieSB0aGUgZmxhZyB0aGUgcGljayBwYXRocyBzZXQgKHdpbmRvdy5fX3ZwUGlja0Fuc3dlcjkwNjIpLAogIC8vIGJlY2F1c2UgdGhpcyBwYWdlJ3MgZmF2b3VyaXRlIHN0YXRlIGlzIG5vdCB3aGF0IGlzIHVuZGVyIHRlc3QgaGVyZSBhbmQgYSB0b2dnbGUgd291bGQgYW5zd2VyIHRoZSBvdGhlciB3YXkKICBhd2FpdCBwLmV2YWx1YXRlKCgpID0+IHsKICAgIHdpbmRvdy5fX3ZwUGlja0Fuc3dlcjkwNjIgPSB0cnVlOwogICAgd2luZG93LnRvYXN0KCdTYXZlZCB0byB0aGUgcXVldWUnLCAyMjAwKTsKICAgIHdpbmRvdy5fX3ZwUGlja0Fuc3dlcjkwNjIgPSBmYWxzZTsKICB9KTsKICBhd2FpdCB3YXRjaCg5MDAwKTsKICBjb25zb2xlLmxvZygncGFzc2l2ZSBwaGFzZSBzZWVuOiAnICsgSlNPTi5zdHJpbmdpZnkoc2VlbikpOwogIGFzc2VydC5vayhzZWVuLnNvbWUoKHMpID0+IHMuaW5kZXhPZihQQVNTSVZFLnNsaWNlKDAsIDMwKSkgPj0gMCksICdhIHBsYWluIHBhc3NpdmUgbm90ZSBzdGlsbCBjb21lcyBiYWNrIGFmdGVyIHRoZSBhbnN3ZXI6ICcgKyBKU09OLnN0cmluZ2lmeShzZWVuKSk7CgogIGFzc2VydC5kZWVwRXF1YWwoZXJyb3JzLCBbXSk7CiAgY29uc29sZS5sb2coJ1BBU1MgYW4gb2ZmZXIgbm90ZSBpcyBub3QgcmVhZCBiYWNrIHdpdGhvdXQgaXRzIGNoaXAsIGFuZCBhIHBsYWluIG5vdGUgc3RpbGwgY29tZXMgYmFjaycpOwp9KS5jYXRjaCgoZSkgPT4geyBjb25zb2xlLmVycm9yKGUpOyBwcm9jZXNzLmV4aXRDb2RlID0gMTsgfSk7Cg=='

BUNDLE_EDITS = [
    ('        heldTxt9062 = heldTxt9062.replace(/\\s+/g, " ").trim();',
     '        heldTxt9062 = heldTxt9062.replace(/\\s+/g, " ").trim();\n'
     '        // Round 14338 (w9-notes): a note that carried an offer chip is not put back without it. Its chip\'s own _displaced\n'
     '        // hands the offer back to the app, which fires it again with the chip attached - measured: the sentence came back\n'
     '        // alone ("This phone may run smoother in Low-end mode") with nothing to press, then read again when it re-fired.\n'
     '        var heldOffer9062 = !!(toastEl && toastEl.querySelector(".vp-offer"));'),
    ('        if (!requeue8725) setTimeout(function () { toastRestore9062(held9062, heldTxt9062); }, heldMs9062);',
     '        if (!requeue8725 && !heldOffer9062) setTimeout(function () { toastRestore9062(held9062, heldTxt9062); }, heldMs9062);'),
    ('    while (toastEl.firstChild) toastEl.removeChild(toastEl.firstChild);\n    for (var i = 0; i < nodes.length; i++) toastEl.appendChild(nodes[i]);',
     '    // Round 14338 (w9-notes): the held nodes may have been repainted while the note was set aside, in which case they\n'
     '    // carry the answer\'s words - the words captured at set-aside time are what go back, not whatever the nodes say now.\n'
     '    var nowTxt9062 = "";\n'
     '    for (var ni9062 = 0; ni9062 < nodes.length; ni9062++) nowTxt9062 += (nodes[ni9062].textContent || "");\n'
     '    if (typeof words9062 === "string" && words9062 && nowTxt9062.replace(/\\s+/g, " ").trim() !== words9062) {\n'
     '      toastPaint9263(words9062, 2600, false, "");\n'
     '      return;\n'
     '    }\n'
     '    while (toastEl.firstChild) toastEl.removeChild(toastEl.firstChild);\n'
     '    for (var i = 0; i < nodes.length; i++) toastEl.appendChild(nodes[i]);'),
]

COVERAGE = """
## Round 14338 (w9): an offer note is not read back without its chip

Round 14281 made the note an answer cuts come back, and that exposed this: an offer note (Low-end mode, battery saver, Data
saver - a sentence plus a "Turn on" chip classed `vp-offer`) came back as the sentence alone. Measured on 98d1fb14: seen
`["Added to favourites: Stub video","🏆 Badge unlocked: First watch","This phone may run smoother in Low-end mode (lighter
effects).Turn on"]` with no chip on the last line, while the chip's `_displaced` had already handed the offer back. An offer
note is not restored now - the hand-back is what brings it back with its chip - and a note restored onto a free line paints
its captured words when the held nodes were repainted while it was set aside. Guard: the offer sentence never comes back
with `chip=false`, the chip was handed back once, and a plain passive note still comes back with its words.
"""


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundles():
    final = {}
    for f in sorted([p for p in os.listdir('.') if re.match(r'app-\d+\.[0-9a-f]+\.js$', p)]):
        s = open(f, 'rb').read().decode('utf-8')
        if s.count(BUNDLE_EDITS[0][0]) != 1:
            continue
        for a, b in BUNDLE_EDITS:
            if s.count(a) != 1:
                raise SystemExit('round ' + N + ': anchor appears ' + str(s.count(a)) + ' times: ' + a[:60])
            s = s.replace(a, b, 1)
        nb = s.encode('utf-8')
        name = f.split('.')[0] + '.' + hashlib.sha1(nb).hexdigest()[:10] + '.js'
        open(name, 'wb').write(nb)
        if name != f:
            os.remove(f)
        final[f] = name
        break
    else:
        raise SystemExit('round ' + N + ': no bundle carries the set-aside anchors')
    html = read('index.html')
    for old, new in final.items():
        if old in html:
            if html.count('src="' + old + '"') != 1:
                raise SystemExit('round ' + N + ': index.html names ' + old + ' ' + str(html.count('src="' + old + '"')) + ' times')
            html = html.replace('src="' + old + '"', 'src="' + new + '"')
    write('index.html', html)
    out = []
    for line in read('scripts/bundles.manifest').splitlines():
        if not line.strip():
            continue
        parts = line.split()
        if parts and not os.path.exists(parts[0]):
            prefix = parts[0].split('.')[0]
            here = [p for p in os.listdir('.') if re.match(re.escape(prefix) + r'\.[0-9a-f]+\.js$', p)]
            if len(here) == 1:
                n = here[0]
                out.append(n + ' ' + n.split('.')[1])
                continue
        out.append(line)
    write('scripts/bundles.manifest', '\n'.join(out) + '\n')
    return final


if __name__ == '__main__':
    final = patch_bundles()
    write(GUARD, base64.b64decode(GUARD_B64).decode('utf-8'))
    cov = read('docs/lane-notes/coverage.md')
    if '## Round ' + N + ' (w9)' not in cov:
        write('docs/lane-notes/coverage.md', cov + ('' if cov.endswith('\n') else '\n') + COVERAGE)
    idx = read('docs/lane-notes.md')
    n = len(re.findall(r'^## ', read('docs/lane-notes/coverage.md'), re.M))
    pat = r'(\| \[coverage\.md\]\(lane-notes/coverage\.md\) \| )\d+( \|)'
    if not re.search(pat, idx):
        raise SystemExit('round ' + N + ': no index row for coverage.md')
    idx = re.sub(pat, lambda m: m.group(1) + str(n) + m.group(2), idx, count=1)
    write('docs/lane-notes.md', idx)
    print('applied round ' + N + ': ' + ', '.join(o + ' -> ' + nn for o, nn in final.items()) + ', guard written, coverage row ' + str(n))
