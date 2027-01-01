#!/usr/bin/env python3
"""Round 16390 (w15): three guards in the downloader family fill their queues with the answer the app reads."""
import os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
PAIRS = [('tests/round9304-the-skipped-link-is-reported.browser.cjs', '.w15-guard-9304.cjs'), ('tests/round9307-the-clear-finished-note-is-one-sentence.browser.cjs', '.w15-guard-9307.cjs'), ('tests/round9308-two-faults-two-sentences.browser.cjs', '.w15-guard-9308.cjs')]
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16390.py', 'patch-module-16390.py', 'scripts/land-16390.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
for guard, staged in PAIRS:
    shutil.copyfile(os.path.join(cwd, staged), os.path.join(cwd, guard))
    subprocess.run(['node', '--check', guard], cwd=cwd, check=True)
print('prep: three guards fill their queues with the answer the app reads')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16390' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16390.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16390')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)
files = [g for g, _ in PAIRS] + [NOTE, INDEX, PREP, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
