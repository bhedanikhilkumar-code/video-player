#!/usr/bin/env python3
"""Round 13454 (w15): the reapply guard's untrusted half names fixed files, not the tree's list."""
import os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round8576-the-reapply-plan-is-authoritative-for-base-hashes.test.cjs'
GUARDSCRIPT = 'scripts/prep-13454-guard8576.py'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PREP, PATCH, LAND = 'scripts/prep-13454.py', 'scripts/patch-13454.py', 'scripts/land-13454.sh'

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)
subprocess.run(['python3', os.path.join(cwd, GUARDSCRIPT)], cwd=cwd, check=True)

ROW = "| 13454 | w15 | 2026-12-23 | Round 13454 (w15): the guard's untrusted half names fixed files |"
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13454 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13454 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13454' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13454.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13454')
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
