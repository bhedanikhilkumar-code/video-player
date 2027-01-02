#!/usr/bin/env python3
"""Round 17656 (w15): the 28 guards that carry a literal "Round <N>" header get their own round number."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17656.py', 'patch-module-17656.py', 'scripts/land-17656.sh'
MARK = 'Round 17656 (w15)'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
note_path = os.path.join(cwd, NOTE)
note = open(note_path, encoding='utf-8').read()
if MARK in note:
    print('prep: this round is already on main, stopping'); sys.exit(3)
touched = []
for name in sorted(os.listdir(os.path.join(cwd, 'tests'))):
    if not name.endswith('.cjs'):
        continue
    p = os.path.join(cwd, 'tests', name)
    s = open(p, encoding='utf-8', errors='ignore').read()
    if 'Round <N>' not in s:
        continue
    m = re.match(r'round-?(\d+)-', name)
    if not m:
        print('prep: REFUSED - cannot read a round number from ' + name); sys.exit(4)
    num = m.group(1)
    s2 = s.replace('Round <N>', 'Round ' + num)
    if 'Round <N>' in s2:
        print('prep: REFUSED - a placeholder survives in ' + name); sys.exit(5)
    open(p, 'w', encoding='utf-8', newline='\n').write(s2)
    touched.append('tests/' + name)
if len(touched) < 28:
    print('prep: REFUSED - expected at least 28 guards with a placeholder header, found ' + str(len(touched))); sys.exit(6)
print('prep: gave ' + str(len(touched)) + ' guards their own round number')
note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17656.md'), encoding='utf-8').read()
open(note_path, 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17656')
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
