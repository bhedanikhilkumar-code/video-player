#!/usr/bin/env python3
"""Round 13436 (w15): the reapply guard takes the landing's own file list.

tests/round8576 drove preflight with ["index.html"], so a landing that relinks - whose prepared tree carries a
scripts/bundles.manifest that differs from HEAD and which that landing does commit - was refused for a manifest "this round
does not commit" that it did commit. Three lanes were stopped by it. The guard takes the list the tree changes now, and the
other half is asserted too: a tree that changes the manifest and does not commit it is still refused, with its own sentence.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round8576-the-reapply-plan-is-authoritative-for-base-hashes.test.cjs'
GUARDSCRIPT = 'scripts/prep-13436-guard8576.py'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13436.py', 'scripts/patch-13436.py', 'scripts/land-13436.sh'

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)

subprocess.run(['python3', os.path.join(cwd, GUARDSCRIPT)], cwd=cwd, check=True)

ROW = '| 13436 | w15 | 2026-12-23 | Round 13436 (w15): the reapply guard takes the landing\'s own file list |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13436 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13436 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13436' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13436.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13436')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
print('prep: lane note row says %d sections' % cnt)

files = [GUARD, GUARDSCRIPT, NOTE, INDEX, NUMBERS, PREP, PATCH, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ')
print('patch ' + PATCH)
