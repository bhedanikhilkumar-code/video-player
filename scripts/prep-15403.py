#!/usr/bin/env python3
"""Round 15403 (w15): the Undo after "Queue matches" writes the queue it says it restored."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round15403-the-undo-of-queue-matches-keeps-the-queue-out.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-15403.py', 'patch-module-15403.py', 'scripts/land-15403.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')
MARK = 'libWroteDrop7472(added9980);'
ANCHOR = 'var okLib7442_1 = saveLib(); renderLib();'
TARGET = 'qPos = sp; saveLib(); renderLib();'
INS = '''      /* Round 15403 (w15): this undo takes out the rows this tab added a moment ago, and the save's merge repairs a
         row this tab wrote less than 15 s ago straight back into the store (libWroteFresh7472) - so "Queue restored"
         wrote nothing, and the next open drew the two videos the undo had just taken out. The drop says so first. */
      libWroteDrop7472(added9980);
'''

base_ref = os.environ.get('VP_BASE') or 'origin/main'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', base_ref], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to ' + base_ref + ' at ' + base)
page = run(['git', 'show', 'HEAD:index.html'])
base_b1 = B1_RE.search(page).group(0)
named = set(re.findall(r'app-\d+\.[0-9a-f]{10}\.js', page))
for f in sorted(os.listdir(cwd)):
    if re.fullmatch(r'app-\d+\.[0-9a-f]{10}\.js', f) and f not in named:
        os.remove(os.path.join(cwd, f)); print('prep: removed the bundle index.html does not name: ' + f)

p = os.path.join(cwd, base_b1)
s = open(p, encoding='utf-8').read()
if MARK not in s:
    i = s.index(ANCHOR)
    j = s.index(TARGET, i)
    s = s[:j] + INS + s[j:]
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('prep: the Queue matches undo drops the rows it removes in ' + base_b1)
else:
    print('prep: the drop is already in ' + base_b1)
subprocess.run(['node', '--check', p], cwd=cwd, check=True)

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 15403' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-15403.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 15403')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, LAND, base_b1]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
