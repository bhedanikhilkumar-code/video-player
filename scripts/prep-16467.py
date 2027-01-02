#!/usr/bin/env python3
"""Round 16467 (w15): two downloader guards read the card the bulk press made."""
import os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
PAIRS = [('tests/round8875-bulk-download-queue-paints-once.browser.cjs', '.w15-guard-8875.cjs'), ('tests/round9408-the-downloader-refuses-youtube-and-nonsense-by-name.browser.cjs', '.w15-guard-9408.cjs')]
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16467.py', 'patch-module-16467.py', 'scripts/land-16467.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
for guard, staged in PAIRS:
    shutil.copyfile(os.path.join(cwd, staged), os.path.join(cwd, guard))
    subprocess.run(['node', '--check', guard], cwd=cwd, check=True)
print('prep: both guards read the card the bulk press made')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16467' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16467.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16467')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = [g for g, _ in PAIRS] + [NOTE, INDEX, PREP, LAND]
# land.py adds package.json to the landing when the base's version is already published, and then the commit plan must name it.
import json as _json
_ver = _json.load(open(os.path.join(cwd, 'package.json'), encoding='utf-8'))['version']
_tags = subprocess.run(['git', 'ls-remote', '--tags', 'origin'], cwd=cwd, capture_output=True, text=True).stdout
_taken = ('refs/tags/v' + _ver) in _tags
if _taken:
    files.append('package.json'); print('prep: v' + _ver + ' is already published, so package.json travels with the plan')
_plan = [{'message_file': '.w15-c1.txt', 'files': [PAIRS[0][0]]},
         {'message_file': '.w15-c2.txt', 'files': [PAIRS[1][0]]},
         {'message_file': '.w15-c3.txt', 'files': [NOTE, INDEX, PREP, LAND] + (['package.json'] if _taken else [])}]
_json.dump(_plan, open(os.path.join(cwd, '.w15-plan-16467.json'), 'w', encoding='utf-8'), indent=1)
print('prep: the commit plan carries ' + str(len(_plan)) + ' commits')
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
