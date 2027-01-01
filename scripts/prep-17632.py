#!/usr/bin/env python3
"""Round 17632 (w15): Esc closes the chip panels the way it closes the palette."""
import hashlib, os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round17632-esc-closes-the-chip-panels.browser.cjs'
S = '.w15-guard-17632.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17632.py', 'patch-module-17632.py', 'scripts/land-17632.sh'
MARK = 'Round 17632 (w15): Esc closes a chip panel'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
# a stray bundle this lane left behind aborts the landing (two bundles numbered app-N), so drop every app-N file
# index.html does not name, before anything else reads one
import glob as _glob
_html0 = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
for _f in _glob.glob(os.path.join(cwd, 'app-[0-9]*.js')):
    if os.path.basename(_f) not in _html0:
        os.remove(_f); print('prep: removed stray ' + os.path.basename(_f))
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
old = re.search(r'app-1\.[0-9a-f]{10}\.js', html).group(0)
src = os.path.join(cwd, old)
s = open(src, encoding='utf-8', errors='replace').read()
if MARK in s:
    print('prep: this round is already on main, stopping'); sys.exit(3)
ANCHOR = 'function setOpen(o) { panel.hidden = !o; btn.setAttribute("aria-expanded", o ? "true" : "false"); if (o) { try { box.focus(); } catch (e) {} } }\n'
if s.count(ANCHOR) != 1:
    print('prep: REFUSED - the paste panel open/close is not where this round expects it'); sys.exit(4)
ADD = ANCHOR + '''  /* Round 17632 (w15): Esc closes a chip panel the way it closes the palette. These four panels closed only when their own
     chip was pressed again, so the same kind of control had two different Escape rules. */
  (function () {
    var pairs17632 = [["plPasteBtn", "plPastePanel"], ["hxBtn", "hxPanel"], ["calBtn", "calPanel"], ["binBtn", "binPanel"]];
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" && e.key !== "Esc") return;
      for (var i = 0; i < pairs17632.length; i++) {
        var chip = $(pairs17632[i][0]), panel = $(pairs17632[i][1]);
        if (!chip || !panel || panel.hidden) continue;
        if (!panel.contains(document.activeElement) && document.activeElement !== chip) continue;
        panel.hidden = true;
        chip.setAttribute("aria-expanded", "false");
        try { chip.focus(); } catch (err) {}
        e.stopPropagation();
        return;
      }
    });
  })();
'''
s = s.replace(ANCHOR, ADD, 1)
new = 'app-1.' + hashlib.sha1(s.encode('utf-8')).hexdigest()[:10] + '.js'
open(os.path.join(cwd, new), 'w', encoding='utf-8', newline='\n').write(s)
os.remove(src)
print('prep: bundle ' + old + ' -> ' + new)
html2 = html.replace(old, new)
if html2 == html:
    print('prep: REFUSED - index.html does not name the bundle this round edits'); sys.exit(5)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html2)
mani = os.path.join(cwd, 'scripts/bundles.manifest')
if os.path.exists(mani):
    m = open(mani, encoding='utf-8').read()
    m2 = re.sub(r'(?m)^' + re.escape(old) + r'[ \t]+\S+$', new + ' ' + new.split('.')[1], m)
    if m2 == m:
        m2 = m.replace(old, new)
    if m2 != m:
        open(mani, 'w', encoding='utf-8', newline='\n').write(m2); print('prep: the bundle manifest names the new bundle')
open(os.path.join(cwd, G), 'w', encoding='utf-8', newline='\n').write(open(os.path.join(cwd, S), encoding='utf-8').read())
print('prep: wrote ' + G)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if MARK not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17632.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17632')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = [new, 'index.html', 'package.json', G, NOTE, INDEX, PREP, LAND, 'scripts/bundles.manifest']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [old], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + old); print('patch ' + PATCH)
