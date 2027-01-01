#!/usr/bin/env python3
"""Round 17242 (w15): two guard repairs - a foreign path and a grown sentence."""
import json, os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
A = 'tests/round17210-the-save-link-sentence-answers-in-the-chosen-language.browser.cjs'
B = 'tests/round11100-a-repeated-note-is-announced-again.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND, PLAN = 'scripts/prep-17242.py', 'patch-module-17242.py', 'scripts/land-17242.sh', '.w15-plan-17242.json'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
for rel, src in ((A, '.w15-fix-17210.cjs'), (B, '.w15-fix-11100.cjs')):
    have = open(os.path.join(cwd, rel), encoding='utf-8').read()
    want = open(os.path.join(cwd, src), encoding='utf-8').read()
    if have == want:
        print('prep: ' + rel + ' already carries its repair')
    else:
        shutil.copyfile(os.path.join(cwd, src), os.path.join(cwd, rel)); print('prep: repaired ' + rel)
    subprocess.run(['node', '--check', rel], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 17242' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17242.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17242')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
plan = []
for name, rel in (('17210', A), ('11100', B)):
    msg = os.path.join(cwd, '.w15-b17242-%s.txt' % name)
    open(msg, 'w', encoding='utf-8', newline='\n').write(
        'Round 17242 (w15): %s stops lying about %s\n' % (os.path.basename(rel),
        'another lane\'s worktree path' if name == '17210' else 'a note that grew a clause'))
    plan.append({'message_file': os.path.basename(msg), 'files': [rel]})
msg = os.path.join(cwd, '.w15-b17242-notes.txt')
open(msg, 'w', encoding='utf-8', newline='\n').write('Round 17242 (w15): the round notes and the lane index\n')
plan.append({'message_file': os.path.basename(msg), 'files': [NOTE, INDEX, PREP, LAND, '.w15-note-17242.md']})
open(os.path.join(cwd, PLAN), 'w', encoding='utf-8', newline='\n').write(json.dumps(plan, indent=1) + '\n')
print('prep: the plan carries %d commit(s)' % len(plan))
files = [A, B, NOTE, INDEX, PREP, LAND, '.w15-note-17242.md']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
