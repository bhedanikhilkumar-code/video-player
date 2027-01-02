#!/usr/bin/env python3
"""Round 17624 (lane w11): the emoji sweep does not walk a settled page. Bundle round: patch, then relink."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
os.chdir(cwd)
OLD1 = '        if (!roots.length) { sweep(document.body); return; }'
NEW1 = '/* round-17624 (lane w11): a batch that carried records but no node worth sweeping swept the WHOLE body instead -\n           so every unrelated mutation on the page paid for a full document walk. Measured on a settled page: six full\n           walks in six seconds with four records between them. The body is swept only when the caller has no records at\n           all, which is the arm-time and language-pass case. */\n        if (!roots.length) { if (!records || !records.length) sweep(document.body); return; }'
OLD2 = '        if (rec.type === "characterData") { if (rec.target && rec.target.parentElement) pendingRoots.push(rec.target.parentElement); }\n        else if (rec.addedNodes) { for (var a = 0; a < rec.addedNodes.length; a++) if (rec.addedNodes[a].nodeType === 1) pendingRoots.push(rec.addedNodes[a]); }'
NEW2 = '/* round-17624 (lane w11): the sweep\'s own output came back to it. Converting an emoji adds a .vp-ic span, that\n           addition is a mutation, and the observer queued another pass for it - measured on a settled page, six passes in\n           six seconds with four records between them, for a page where nothing changed. A node the sweep itself made is\n           skipped here, so the pass that converts an emoji is the last one for it. */\n        if (rec.type === "characterData") { var peW = rec.target && rec.target.parentElement; if (peW && !(peW.closest && peW.closest(".vp-ic"))) pendingRoots.push(peW); }\n        else if (rec.addedNodes) { for (var a = 0; a < rec.addedNodes.length; a++) { var nW = rec.addedNodes[a]; if (nW.nodeType !== 1) continue; if (nW.closest && nW.closest(".vp-ic")) continue; if (nW.tagName === "svg" || (nW.classList && nW.classList.contains("vp-ic"))) continue; pendingRoots.push(nW); } }'
html = open('index.html', encoding='utf-8', errors='surrogateescape').read()
m = re.search(r'app-1\.[0-9a-f]{10}\.js', html)
if not m:
    print('round 17624: index.html names no app-1 bundle'); sys.exit(5)
old_bundle = m.group(0)
text = open(old_bundle, encoding='utf-8', errors='surrogateescape').read()
if 'round-17624' in text:
    print('round 17624: already applied'); sys.exit(0)
if text.count(OLD1) != 1 or text.count(OLD2) != 1:
    print('round 17624: the sweep is not where this round left it (%d, %d) - re-read it' % (text.count(OLD1), text.count(OLD2))); sys.exit(5)
text = text.replace(OLD1, NEW1).replace(OLD2, NEW2)
open(old_bundle, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(text)
subprocess.run(['node', '--check', old_bundle], check=True)
subprocess.run(['node', 'scripts/vp-relink.cjs', old_bundle], check=True, capture_output=True, text=True)
new_html = open('index.html', encoding='utf-8', errors='surrogateescape').read()
print('round 17624: applied, %s -> %s' % (old_bundle, re.search(r'app-1\.[0-9a-f]{10}\.js', new_html).group(0)))
