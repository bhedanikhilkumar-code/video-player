#!/usr/bin/env python3
"""Round 17052 (w15): a queued row keeps the error code the server sent."""
import hashlib, os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round17052-a-row-keeps-the-code-the-server-sent.browser.cjs'
S = '.w15-guard-17052.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17052.py', 'patch-module-17052.py', 'scripts/land-17052.sh'
base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
old = re.search(r'app-2\.[0-9a-f]{10}\.js', html).group(0)
src = os.path.join(cwd, old)
s = open(src, encoding='utf-8', errors='replace').read()

OLD = '''            if (s.status === "error") return rej(s.error || { code: "extract_failed" });'''
NEW = '''            /* Round 17052 (w15): the server sends its error as a plain code string (error: "site_blocked"), and this line
               handed that string straight to the rejection, so the row read e.code on a string, found nothing, and said "the free
               server did not say why" while the app held a sentence for exactly that code. The code is carried in the shape the
               rest of the file reads. */
            if (s.status === "error") {
              var errCode17052 = s.error;
              return rej(errCode17052 && typeof errCode17052 === "object" ? errCode17052 : { code: (typeof errCode17052 === "string" && errCode17052) || "extract_failed" });
            }'''
if s.count(OLD) != 1:
    print('prep: REFUSED - the error branch is not where this round expects it'); sys.exit(3)
s = s.replace(OLD, NEW)

data = s.encode('utf-8')
new = 'app-2.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
open(os.path.join(cwd, new), 'wb').write(data)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html.replace(old, new))
os.remove(src)
print('prep: the cancel ends the resumed poll (' + old + ' -> ' + new + ')')
shutil.copyfile(os.path.join(cwd, S), os.path.join(cwd, G))
subprocess.run(['node', '--check', G], cwd=cwd, check=True)
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 17052' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17052.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17052')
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
