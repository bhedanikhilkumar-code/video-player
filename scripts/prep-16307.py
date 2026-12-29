#!/usr/bin/env python3
"""Round 16307 (w15): the last two guards that loaded the harness from a lane path read it from their own tree."""
import os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G15390 = 'tests/round15390-lyrics-sync-reaches-the-count.browser.cjs'
G15459 = 'tests/round15459-import-names-a-note-it-cannot-file.browser.cjs'
S15390, S15459 = '.w15-guard-15390.cjs', '.w15-guard-15459.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16307.py', 'patch-module-16307.py', 'scripts/land-16307.sh'

base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)

shutil.copyfile(os.path.join(cwd, S15390), os.path.join(cwd, G15390))
shutil.copyfile(os.path.join(cwd, S15459), os.path.join(cwd, G15459))
for g in (G15390, G15459):
    src = open(os.path.join(cwd, g), encoding='utf-8').read()
    if '/home/sandbox/' in src:
        raise SystemExit('prep: %s still carries a lane path' % g)
    subprocess.run(['node', '--check', g], cwd=cwd, check=True)
print('prep: both guards read their harness from their own tree')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16307' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16307.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16307')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = [G15390, G15459, NOTE, INDEX, PREP, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete '); print('patch ' + PATCH)
