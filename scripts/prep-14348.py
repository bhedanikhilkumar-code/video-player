#!/usr/bin/env python3
"""Round 14348 (w15, notes): re-apply the measurements section onto the tree it is given. Writes no package.json and does not
touch the lane index's total sentence - both belong to the landing."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round14348-open-a-card-measurements.test.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-14348.py', 'scripts/patch-14348.py', 'scripts/land-14348.sh'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 14348' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-14348.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 14348')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
    print('prep: the lane note row says %d sections' % cnt)
files = [GUARD, NOTE, INDEX, PREP, PATCH, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete'); print('patch ' + PATCH)
