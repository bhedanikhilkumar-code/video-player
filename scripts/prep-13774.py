#!/usr/bin/env python3
"""Round 13774 (w15): the list takes one insertion per repaint."""
import json, os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round13774-attach.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'; INDEX = 'docs/lane-notes.md'; NUMBERS = 'rounds/NUMBERS.md'
PREP, PATCH, LAND = 'scripts/prep-13774.py', 'scripts/patch-13774.py', 'scripts/land-13774.sh'
TOOL = 'scripts/attach-filllist-13774.mjs'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
for f in sorted(os.listdir(cwd)):
    if not re.fullmatch(r'app-[0-9]+\.[0-9a-f]{10}\.js', f) or f == base_bundle: continue
    if subprocess.run(['git', 'ls-files', '--error-unmatch', f], cwd=cwd, capture_output=True).returncode == 0: continue
    os.remove(os.path.join(cwd, f)); print('prep: removed the untracked bundle index.html does not name: ' + f)
cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)
if 'vpRowFrag13774' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read():
    print('prep: the tree already carries the round')
else:
    r = subprocess.run(['node', TOOL, cur_bundle, cur_bundle + '.rw'], cwd=cwd, capture_output=True, text=True)
    if r.returncode != 0: raise SystemExit('prep: the attach failed (%d): %s' % (r.returncode, (r.stderr or r.stdout).strip()[:400]))
    print('prep: ' + (r.stdout or '').strip().split('\n')[0])
    os.replace(os.path.join(cwd, cur_bundle + '.rw'), os.path.join(cwd, cur_bundle))
    subprocess.run(['node', '--check', cur_bundle], cwd=cwd, check=True)
    r2 = subprocess.run(['node', 'scripts/vp-relink.cjs', cur_bundle], cwd=cwd, capture_output=True, text=True)
    if r2.returncode != 0: raise SystemExit('prep: vp-relink failed (%d): %s' % (r2.returncode, (r2.stderr or r2.stdout).strip()[:400]))
    cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)
    print('prep: the list takes one insertion, in ' + cur_bundle)
ROW = "| 13774 | w15 | 2026-12-24 | Round 13774 (w15): the list takes one insertion per repaint |"
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13774 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13774 row')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13774' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13774.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 13774')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx: open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
print('prep: lane note row says %d sections' % cnt)
files = ['index.html', cur_bundle, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, NUMBERS, PREP, PATCH, LAND, TOOL]
if not os.path.exists(os.path.join(cwd, GUARD)): raise SystemExit('prep: ' + GUARD + ' is not in the tree')
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH] + [base_bundle], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + base_bundle); print('patch ' + PATCH)
