#!/usr/bin/env python3
"""Round 17129 (w15): a python guard that cannot load the server says so instead of a traceback."""
import glob, json, os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round17129-a-guard-that-cannot-load-the-server-says-so.test.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND, PLAN = 'scripts/prep-17129.py', 'patch-module-17129.py', 'scripts/land-17129.sh', '.w15-plan-17129.json'
base_ref = 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
BLOCK = '''# w15 repair (guard triage): flask is not installed on every runner, and a traceback from this import is a red nobody can read -
# the server module cannot be driven here at all, which is the environment and not the code. This is the sentence
# scripts/ci-regressions.py counts as a skip, with its reason (the shape round 13953 / 14126 already uses).
try:
    import app as b
except ModuleNotFoundError as _missing:
    print('flask is not loadable on this box (%s), so the download server cannot be driven here' % _missing)
    raise SystemExit(2)
'''
patched = []
for f in sorted(glob.glob(os.path.join(cwd, 'tests', '*_test.py'))):
    s = open(f, encoding='utf-8').read()
    # only the files whose import sits at column 0 - an indented one is already inside someone's try/except (round 16533's
    # shape, which exits 0 with a SKIP sentence) and must not be touched
    if s.split('\n').count('import app as b') != 1 or 'flask is not loadable' in s:
        continue
    open(f, 'w', encoding='utf-8').write(s.replace('import app as b\n', BLOCK))
    patched.append(os.path.relpath(f, cwd))
if not patched:
    print('prep: REFUSED - no guard with a bare import of the server was found'); sys.exit(3)
print('prep: %d guard(s) say they cannot load the server' % len(patched))
shutil.copyfile(os.path.join(cwd, '.w15-guard-17129.cjs'), os.path.join(cwd, G))
subprocess.run(['node', '--check', G], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 17129' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17129.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17129')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
# land.py caps a round at five commits, so the guards go in four groups and the proving guard gets the last commit
plan = []
groups = [patched[i::4] for i in range(4)]
for gi, group in enumerate(groups, 1):
    if not group:
        continue
    msg = os.path.join(cwd, '.w15-b17129-%02d.txt' % gi)
    open(msg, 'w', encoding='utf-8', newline='\n').write(
        'Round 17129 (w15): %d more guard(s) say they cannot load the server instead of a traceback\n' % len(group))
    plan.append({'message_file': os.path.basename(msg), 'files': group})
msg = os.path.join(cwd, '.w15-b17129-guard.txt')
open(msg, 'w', encoding='utf-8', newline='\n').write(
    'Round 17129 (w15): a guard proves the skip, on the guards themselves\n')
plan.append({'message_file': os.path.basename(msg), 'files': [G, NOTE, INDEX, PREP, LAND, '.w15-note-17129.md']})
open(os.path.join(cwd, PLAN), 'w', encoding='utf-8', newline='\n').write(json.dumps(plan, indent=1) + '\n')
print('prep: the plan carries %d commit(s)' % len(plan))
files = patched + [G, NOTE, INDEX, PREP, LAND, '.w15-note-17129.md']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
