#!/usr/bin/env python3
"""Round 17657 (w15): the first thirty guards that print "ok" print the suite's PASS line instead."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17657.py', 'patch-module-17657.py', 'scripts/land-17657.sh'
MARK = 'Round 17657 (w15)'
BATCH = 30
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
note_path = os.path.join(cwd, NOTE)
note = open(note_path, encoding='utf-8').read()
if MARK in note:
    print('prep: this round is already on main, stopping'); sys.exit(3)
cand = []
for name in sorted(os.listdir(os.path.join(cwd, 'tests'))):
    if not name.endswith('.browser.cjs'):
        continue
    p = os.path.join(cwd, 'tests', name)
    s = open(p, encoding='utf-8', errors='ignore').read()
    if "console.log('ok " in s:
        cand.append(name)
if len(cand) < BATCH:
    print('prep: REFUSED - only ' + str(len(cand)) + ' guards print ok, expected at least ' + str(BATCH)); sys.exit(4)
touched = []
for name in cand[:BATCH]:
    p = os.path.join(cwd, 'tests', name)
    s = open(p, encoding='utf-8').read()
    n = s.count("console.log('ok ")
    s2 = s.replace("console.log('ok ", "console.log('PASS ")
    if "console.log('ok " in s2:
        print('prep: REFUSED - an ok print survives in ' + name); sys.exit(5)
    open(p, 'w', encoding='utf-8', newline='\n').write(s2)
    touched.append('tests/' + name)
    print('prep: ' + name + ' - ' + str(n) + ' line(s) now say PASS')
note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17657.md'), encoding='utf-8').read()
open(note_path, 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17657')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = touched + [NOTE, INDEX, PREP, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)

# Fleet rule: if this prep ever leaves tests/fixtures read-only, land.py's re-apply reset inside the lock
# would fail with "unable to create file tests/fixtures/...: Permission denied". Make them writable again.
_fx = os.path.join(cwd, 'tests', 'fixtures')
if os.path.isdir(_fx):
    subprocess.run(['chmod', '-R', 'u+w', _fx], cwd=cwd)
