#!/usr/bin/env python3
"""Round 13458 (w15): a queue action paints the queue, not every list.

queueAdd and the clear-queue handler both ended in renderLib(), which repaints all four lists. Measured on one add+clear with 400
history rows: 402 rows rebuilt in Recently watched, 31 in Favourites, 31 in Watch later, 4,550 click listeners added and 0
removed, 1.255 MB of heap per cycle against a 0.004 MB control. 12471 already paints only the queue on a queue row removal;
renderQueueOnly13458 is that shape for the two paths that still called renderLib.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13458-the-queue-action-paints-the-queue.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13458.py', 'scripts/patch-13458.py', 'scripts/land-13458.sh'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

P = {'HELPER': '  /* Round 13458 (w15): adding to the queue and clearing it repainted every list. Measured on one add+clear: 402 rows\n     rebuilt in Recently watched, 4,550 click listeners added and 0 removed, 1.255 MB of heap per cycle against 0.004 MB for a\n     harmless resize, and 188-228 ms of repaint on each action. The queue is the list that changed, and 12471 already paints\n     only the queue on a row removal; this is that same shape for the two paths that still called renderLib, with the queue\'s\n     own bar, starts and next-row painters so nothing the queue shows is left behind. */\n  function renderQueueOnly13458() {\n    paintQueue12471();\n    if (typeof paintQueueStarts === "function") paintQueueStarts();\n    if (typeof paintQueueNextRow === "function") paintQueueNextRow();\n    if (typeof renderCounts === "function") renderCounts();\n    if (typeof miniQueueBtns === "function") miniQueueBtns();\n    if (typeof scrollQueueCurrent === "function") scrollQueueCurrent();\n    if (typeof window.__vpQProgStale === "function" ? window.__vpQProgStale() : true) {\n      if (typeof window.__vpQProgTick === "function") window.__vpQProgTick();\n      else if (typeof updateQProg === "function") updateQProg();\n    }\n  }\n', 'ANCHOR_ADD': '    queueAddLastOk7455 = saveLib(); renderLib();', 'NEW_ADD': '    queueAddLastOk7455 = saveLib(); renderQueueOnly13458();', 'ANCHOR_CLEAR': 'var okLib7445_2 = saveLib(); renderLib();', 'NEW_CLEAR': 'var okLib7445_2 = saveLib(); renderQueueOnly13458();', 'ANCHOR_RENDERLIB': '  function renderLib() {\n    if (!window.__vpLibBootReady9349) { window.__vpLibBootPending9349 = true; return; }', 'NEW_RENDERLIB': '  /* Round 13458 (w15): adding to the queue and clearing it repainted every list. Measured on one add+clear: 402 rows\n     rebuilt in Recently watched, 4,550 click listeners added and 0 removed, 1.255 MB of heap per cycle against 0.004 MB for a\n     harmless resize, and 188-228 ms of repaint on each action. The queue is the list that changed, and 12471 already paints\n     only the queue on a row removal; this is that same shape for the two paths that still called renderLib, with the queue\'s\n     own bar, starts and next-row painters so nothing the queue shows is left behind. */\n  function renderQueueOnly13458() {\n    paintQueue12471();\n    if (typeof paintQueueStarts === "function") paintQueueStarts();\n    if (typeof paintQueueNextRow === "function") paintQueueNextRow();\n    if (typeof renderCounts === "function") renderCounts();\n    if (typeof miniQueueBtns === "function") miniQueueBtns();\n    if (typeof scrollQueueCurrent === "function") scrollQueueCurrent();\n    if (typeof window.__vpQProgStale === "function" ? window.__vpQProgStale() : true) {\n      if (typeof window.__vpQProgTick === "function") window.__vpQProgTick();\n      else if (typeof updateQProg === "function") updateQProg();\n    }\n  }\n  function renderLib() {\n    if (!window.__vpLibBootReady9349) { window.__vpLibBootPending9349 = true; return; }'}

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
if 'Round 13458' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read():
    print('prep: the tree already carries the round')
else:
    p = os.path.join(cwd, base_bundle)
    s = open(p, encoding='utf-8').read()
    for old, new, what in ((P['ANCHOR_RENDERLIB'], P['NEW_RENDERLIB'], 'the renderLib body'), (P['ANCHOR_ADD'], P['NEW_ADD'], 'queueAdd'), (P['ANCHOR_CLEAR'], P['NEW_CLEAR'], 'the clear-queue handler')):
        if s.count(old) != 1:
            raise SystemExit('prep: the %s anchor is in the bundle %d times, expected 1' % (what, s.count(old)))
        s = s.replace(old, new, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)
    print('prep: a queue action paints the queue, in ' + base_bundle)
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

ROW = '| 13458 | w15 | 2026-12-23 | Round 13458 (w15): the history list keeps its day headers |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13458 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13458 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13458' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13458.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13458')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13458' in note:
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
