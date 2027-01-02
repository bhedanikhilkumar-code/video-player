#!/usr/bin/env python3
"""Round 17557 (w15): retire the What's-New card-name guards - they pinned names the app no longer carries."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17557.py', 'patch-module-17557.py', 'scripts/land-17557.sh'
MARK = 'Round 17557 (w15)'
PIN = re.compile(r"whatsNewList \.wnew-name'\)\?\.textContent===T\('")
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
note_path = os.path.join(cwd, NOTE)
note = open(note_path, encoding='utf-8').read()
if MARK in note:
    print('prep: this round is already on main, stopping'); sys.exit(3)
doomed = []
for name in sorted(os.listdir(os.path.join(cwd, 'tests'))):
    if not name.endswith('.cjs'):
        continue
    p = os.path.join(cwd, 'tests', name)
    try:
        s = open(p, encoding='utf-8', errors='ignore').read()
    except Exception:
        continue
    if PIN.search(s):
        doomed.append('tests/' + name)
if len(doomed) != 249:
    print('prep: REFUSED - expected 249 card-name guards, found ' + str(len(doomed))); sys.exit(4)
for g in doomed:
    os.remove(os.path.join(cwd, g))
print('prep: retired ' + str(len(doomed)) + ' card-name guards')
note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17557.md'), encoding='utf-8').read()
open(note_path, 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17557')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = [NOTE, INDEX, PREP, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + doomed, cwd=cwd, check=True)
open(os.path.join(cwd, '.w15-delete-17557.txt'), 'w').write('\n'.join(doomed) + '\n')
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + ' '.join(doomed)); print('patch ' + PATCH)
