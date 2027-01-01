#!/usr/bin/env python3
"""Round 13717 (w15): a fitted chip is collectable.

Every successful chip fit pushed a closure into window.__relang, and that closure captured the fit's own list - {el, name}
objects holding the chip buttons. __relang is never pruned, so every chip ever fitted stayed alive after its row was repainted.
The list holds weak references now, so a chip the page no longer shows can be collected, and a language change still re-fits the
chips that are still there.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13717-a-fitted-chip-is-collectable.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
HTML = 'index.html'
PREP, PATCH, LAND = 'scripts/prep-13717.py', 'scripts/patch-13717.py', 'scripts/land-13717.sh'

A_LIST = "    var list = pendingFit13407.slice();\n    if (!list.length) return;"
NEW_LIST = ("    var list = pendingFit13407.slice();\n"
            "    if (!list.length) return;\n"
            "    /* Round 13717 (w15): every successful fit pushed a closure into window.__relang, and that closure captured this\n"
            "       fit's list - {el, name} objects holding the chip buttons. __relang is never pruned, so every chip ever fitted stayed\n"
            "       alive after its row was repainted: 5 detached chip buttons at boot on a 200-row history, 110 after twenty\n"
            "       repaints of the Recent row, and the retainer path of a detached chip was\n"
            "       button.chip <- {el, name} <- Array <- closure scope (list) <- window.__relang. The list holds weak references\n"
            "       now: a chip the page no longer shows is collectable, and a language change still re-fits the chips still there. */\n"
            "    var weak13407 = typeof WeakRef === \"function\";\n"
            "    if (weak13407) list = list.map(function (x) { return { ref: new WeakRef(x.el), name: x.name }; });\n"
            "    var elOf13407 = function (x) { if (!weak13407) return x.el; return x.ref ? x.ref.deref() : null; };")
A_EL = "        b = list[i].el;\n"
NEW_EL = "        b = elOf13407(list[i]);\n        if (!b) continue;\n"

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)

html = open(os.path.join(cwd, HTML), encoding='utf-8').read()
if 'Round 13717' in html:
    print('prep: the tree already carries the round')
else:
    if html.count(A_LIST) != 1:
        raise SystemExit('prep: the fit list anchor is in index.html %d times, expected 1' % html.count(A_LIST))
    if html.count(A_EL) != 2:
        raise SystemExit('prep: the chip read anchor is in index.html %d times, expected 2' % html.count(A_EL))
    html = html.replace(A_LIST, NEW_LIST, 1).replace(A_EL, NEW_EL)
    open(os.path.join(cwd, HTML), 'w', encoding='utf-8', newline='\n').write(html)
    print('prep: the fit list holds weak references, in index.html')

base_pkg = json.loads(run(['git', 'show', 'HEAD:package.json']))
major, minor, _p = (int(x) for x in re.findall(r'\d+', base_pkg['version'])[:3])
version = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
pkg_text = open(os.path.join(cwd, PKG), encoding='utf-8').read()
if '"version": "%s"' % version not in pkg_text:
    pkg_text = re.sub(r'("version":\s*")[^"]*(")', lambda m: m.group(1) + version + m.group(2), pkg_text, count=1)
    json.loads(pkg_text)
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg_text)
    print('prep: package.json carries %s, one step above the base %s' % (version, base_pkg['version']))

ROW = "| 13717 | w15 | 2026-12-23 | Round 13717 (w15): a fitted chip is collectable |"
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13717 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13717 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13717' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13717.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13717')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
print('prep: lane note row says %d sections' % cnt)

files = [HTML, GUARD, NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree')
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete')
print('patch ' + PATCH)
