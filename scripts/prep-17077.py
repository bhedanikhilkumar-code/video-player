#!/usr/bin/env python3
"""Round 17077 (w15): a resumed download that failed for its link keeps that code."""
import hashlib, os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round17077-a-resumed-error-keeps-its-code.browser.cjs'
S = '.w15-guard-17077.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17077.py', 'patch-module-17077.py', 'scripts/land-17077.sh'
base_ref = 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
# stray bundles for a number index.html does not name are removed: relink refuses a tree with two bundles of one number
for f in sorted(os.listdir(cwd)):
    if re.match(r'app-[0-9]+\.[0-9a-f]{10}\.js$', f):
        if ('"' + f + '"') not in open(os.path.join(cwd, 'index.html'), encoding='utf-8').read():
            os.remove(os.path.join(cwd, f)); print('prep: removed the stray bundle ' + f)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
old = re.search(r'app-2\.[0-9a-f]{10}\.js', html).group(0)
src = os.path.join(cwd, old)
s = open(src, encoding='utf-8', errors='replace').read()
OLD = '        if (s.status === "error") return dlTaskLost13970(rec, "stalled");'
NEW = '''        /* Round 17077 (w15): the server says why a task failed, and a code the app already has a sentence for was thrown away
           here - measured with a link the server will not fetch (site_blocked): the card said "This download did not finish. Tap
           Retry, or try again in a minute." while the app held "This site blocked the free server...". The code is kept when it is
           one the app knows, and an unknown or empty answer keeps the old line. */
        if (s.status === "error") return dlTaskLost13970(rec, (typeof s.error === "string" && ERR[s.error]) ? s.error : "stalled");'''
if s.count(OLD) != 1:
    print('prep: REFUSED - the resumed error branch is not where this round expects it'); sys.exit(3)
s = s.replace(OLD, NEW)
data = s.encode('utf-8')
new = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
open(os.path.join(cwd, new), 'wb').write(data)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html.replace(old, new))
os.remove(src)
print('prep: the resumed error keeps its code (' + old + ' -> ' + new + ')')
shutil.copyfile(os.path.join(cwd, S), os.path.join(cwd, G))
subprocess.run(['node', '--check', G], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 17077' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17077.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17077')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
mani = os.path.join(cwd, 'scripts/bundles.manifest')
if os.path.exists(mani):
    m = open(mani, encoding='utf-8').read()
    m2 = re.sub(r'(?m)^' + re.escape(old) + r'[ \t]+\S+$', new + ' ' + new.split('.')[1], m)
    if m2 == m:
        m2 = m.replace(old, new)
    if m2 != m:
        open(mani, 'w', encoding='utf-8', newline='\n').write(m2); print('prep: the bundle manifest names the new bundle')
files = [new, 'index.html', 'package.json', G, NOTE, INDEX, PREP, LAND, 'scripts/bundles.manifest']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [old], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + old); print('patch ' + PATCH)
