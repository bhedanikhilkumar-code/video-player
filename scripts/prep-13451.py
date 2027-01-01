#!/usr/bin/env python3
"""Round 13451 (w15): the lane file says why 13447's commit subject reads as the 13436 round.

39bce03d is the day-headers round; its subject says the 13436 fix round's title, because the 13447 title and message files were
derived from the 13436 ones after those had been overwritten. This round writes the explanation where the next reader of git
log will find it, and changes nothing else.
"""
import os, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PREP, PATCH, LAND = 'scripts/prep-13451.py', 'scripts/patch-13451.py', 'scripts/land-13451.sh'

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)

ROW = "| 13451 | w15 | 2026-12-23 | Round 13451 (w15): the lane file says why 13447's commit subject reads as 13436 |"
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13451 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13451 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13451' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13451.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13451')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx2 = idx.replace('[w15.md](lane-notes/w15.md) | ', '[w15.md](lane-notes/w15.md) | ')
import re
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
print('prep: lane note row says %d sections' % cnt)

files = [NOTE, INDEX, NUMBERS, PREP, PATCH, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ')
print('patch ' + PATCH)
