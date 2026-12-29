#!/usr/bin/env python3
"""Round 16194 (w15): the 14453 guard runs again, and a blurred note follows the store."""
import os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round14453-untouched-note-cannot-overwrite.browser.cjs'
STAGED = '.w15-guard-14453.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16194.py', 'patch-module-16194.py', 'scripts/land-16194.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

MARK = '    b.addEventListener("blur", noteFlush);'
ADD = '''    /* Round 16194 (w15): round 16160 kept a draft safe by a flag that only renderNotes cleared, so a tab that had typed once
       never followed another tab again - the 14453 guard's control case (A edits, B follows) caught it. The flag now clears
       where the person leaves the box, which is when the draft stops being a draft. */
    b.addEventListener("blur", function () { noteDirty1017 = false; noteFlush(); });'''

base_ref = os.environ.get('VP_TREE_BASE') or os.environ.get('VP_BASE') or 'origin/main'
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
if ADD in s:
    print('prep: the blur already clears the draft flag')
else:
    n = s.count(MARK)
    if n != 1:
        raise SystemExit('prep: the blur anchor appears %d times, expected 1' % n)
    s = s.replace(MARK, ADD, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('prep: a blurred note follows the store in ' + base_b1)
subprocess.run(['node', '--check', p], cwd=cwd, check=True)

shutil.copyfile(os.path.join(cwd, STAGED), os.path.join(cwd, GUARD))
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)
print('prep: the 14453 guard runs without the fake iframe')

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16194' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16194.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16194')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, LAND, base_b1]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
