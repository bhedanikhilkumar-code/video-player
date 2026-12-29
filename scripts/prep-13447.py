#!/usr/bin/env python3
"""Round 13447 (w15): the history list keeps its day headers.

The history list is grouped by day - Today, Yesterday, with a "Queue this day" and a "Clear this day" chip on each header - and
the headers are painted by a wrapper around renderLib that two repaints skip. Measured: 6 day headers at boot, 0 after Mark
watched up to here, 0 after removing a row. The removal half is a regression from 13380, which narrowed the removal to a
history-only repaint; the Mark watched half predates it. One fix covers both: repaint the headers after the list.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13447-the-history-list-keeps-its-day-headers.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13447.py', 'scripts/patch-13447.py', 'scripts/land-13447.sh'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

P = {'INSIDE': '    /* Round 13447 (w15): the day headers are painted by a later wrapper around renderLib, so a repaint that does not run that\n       wrapper loses them - the history list came back as one flat run of rows after a removal, which is what a person sees. */\n    if (typeof paintHistDays === "function") paintHistDays();\n', 'AFTER': '    if (typeof paintHistAndFavs11372 === "function") paintHistAndFavs11372(); else renderLib();\n    /* Round 13447 (w15): this repaint does not run the wrapper that draws the day headers either, so marking a run watched\n       flattened the history list the same way a removal did. */\n    if (typeof paintHistDays === "function") paintHistDays();\n', 'OLD_ANCHOR': '    if (typeof histFinRender === "function") histFinRender();', 'OLD_ANCHOR2': '    if (typeof paintHistAndFavs11372 === "function") paintHistAndFavs11372(); else renderLib();'}

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
for f in sorted(os.listdir(cwd)):
    if not re.fullmatch(r'app-[0-9]+\.[0-9a-f]{10}\.js', f) or f == base_bundle:
        continue
    tracked = subprocess.run(['git', 'ls-files', '--error-unmatch', f], cwd=cwd, capture_output=True).returncode == 0
    if tracked:
        continue
    os.remove(os.path.join(cwd, f))
    print('prep: removed the untracked bundle index.html does not name: ' + f)
cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)
if 'Round 13447' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read():
    print('prep: the tree already carries the round')
else:
    p = os.path.join(cwd, base_bundle)
    s = open(p, encoding='utf-8').read()
    for old, new, what in ((P['OLD_ANCHOR'], P['INSIDE'] + P['OLD_ANCHOR'], 'the history-only repaint'), (P['OLD_ANCHOR2'], P['AFTER'], 'the mark-watched repaint')):
        if s.count(old) != 1:
            raise SystemExit('prep: the %s anchor is in the bundle %d times, expected 1' % (what, s.count(old)))
        s = s.replace(old, new, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)
    print('prep: the history list repaints its day headers, in ' + base_bundle)
    subprocess.run(['node', 'scripts/vp-relink.cjs', base_bundle], cwd=cwd, check=True, capture_output=True)
    cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)

base_pkg = json.loads(run(['git', 'show', 'HEAD:package.json']))
major, minor, _patch = (int(x) for x in re.findall(r'\d+', base_pkg['version'])[:3])
version = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
pkg_text = open(os.path.join(cwd, PKG), encoding='utf-8').read()
if '"version": "%s"' % version not in pkg_text:
    pkg_text = re.sub(r'("version":\s*")[^"]*(")', lambda m: m.group(1) + version + m.group(2), pkg_text, count=1)
    json.loads(pkg_text)
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg_text)
key = lambda v: tuple(int(x) for x in re.findall(r'\d+', v)[:3])
if key(version) <= key(base_pkg['version']):
    raise SystemExit('prep: %s is not ahead of the base %s' % (version, base_pkg['version']))
print('prep: package.json carries %s, one step above the base %s' % (version, base_pkg['version']))

ROW = '| 13447 | w15 | 2026-12-23 | Round 13447 (w15): the history list keeps its day headers |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13447 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13447 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13447' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13447.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13447')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13447' in note:
    idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
    n = len([l for l in note.split('\n') if l.startswith('## ')])
    idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(n) + m.group(2), idx)
    if idx2 != idx:
        open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
    print('prep: lane note row says %d sections' % n)

files = ['index.html', cur_bundle, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree')
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH] + [base_bundle], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + base_bundle)
print('patch ' + PATCH)
