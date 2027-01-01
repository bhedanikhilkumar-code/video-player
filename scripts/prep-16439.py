#!/usr/bin/env python3
"""Round 16439 (w15): a batch download that was running is found again after a reload."""
import hashlib, os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round16439-a-running-batch-download-is-found-after-a-reload.browser.cjs'
S = '.w15-guard-reload.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16439.py', 'patch-module-16439.py', 'scripts/land-16439.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
old = re.search(r'app-2\.[0-9a-f]{10}\.js', html).group(0)
src = os.path.join(cwd, old)
s = open(src, encoding='utf-8', errors='replace').read()
anchor = 'runTask(it.body, function (p, st) { clearWakeQ();'
if s.count(anchor) != 1:
    print('prep: REFUSED - the queue start is not where this round expects it'); sys.exit(3)
save = ('dlTaskSave13970({ body: it.body, kind: (it.body && it.body.kind) || "video", url: (it.body && it.body.url) || "", '
        'title: it.title || "", started: Date.now() });\n    ')
s = s.replace(anchor, save + anchor)
oldcb = 'if (ans && ans.reused) { it.shared = true; qRender(); }'
if s.count(oldcb) != 1:
    print('prep: REFUSED - the start callback is not where this round expects it'); sys.exit(4)
newcb = ('var rec13970 = dlTaskRead13970() || { body: it.body, kind: (it.body && it.body.kind) || "video", url: (it.body && it.body.url) || "", title: it.title || "", started: Date.now() }; '
         'rec13970.id = id; dlTaskSave13970(rec13970);\n      ' + oldcb)
s = s.replace(oldcb, newcb)
data = s.encode('utf-8')
new = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
open(os.path.join(cwd, new), 'wb').write(data)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html.replace(old, new))
os.remove(src)
print('prep: the queue row records its task, so a reload finds it again (' + old + ' -> ' + new + ')')
shutil.copyfile(os.path.join(cwd, S), os.path.join(cwd, G))
subprocess.run(['node', '--check', G], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16439' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16439.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16439')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
mani = os.path.join(cwd, 'scripts/bundles.manifest')
if os.path.exists(mani):
    m = open(mani, encoding='utf-8').read()
    m2 = m.replace(old, new)
    if m2 == m and new not in m:
        m2 = m.rstrip('\n') + '\n' + new + ' ' + new.split('.')[1] + '\n'
    if m2 != m:
        open(mani, 'w', encoding='utf-8', newline='\n').write(m2); print('prep: the bundle manifest names the new bundle')
files = [new, 'index.html', G, NOTE, INDEX, PREP, LAND, 'scripts/bundles.manifest']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [old], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + old); print('patch ' + PATCH)
