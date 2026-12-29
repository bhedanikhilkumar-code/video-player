#!/usr/bin/env python3
"""Round 16160 (w15): a note being typed is not replaced by another tab's write."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round10417-typing-in-a-note-is-not-clobbered-by-another-tab.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16160.py', 'patch-module-16160.py', 'scripts/land-16160.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

MARK_A = '  var noteTimer = null, noteShown = null, notePainted14453 = "";'
ADD_A = MARK_A + '''
  /* Round 16160 (w15): the save sets notePainted14453 to the box's own text, so half a second after a keystroke a draft looked
     exactly like text this tab had painted - and the storage handler below then treated another tab's write as newer than an
     untouched box and replaced what the person was typing. A draft says so here. */
  var noteDirty1017 = false;'''

MARK_B = '''    b.addEventListener("input", function () {
      /* Round 13671 (w9-notes): the first edit of a note longer than the limit is where it is cut'''
ADD_B = '''    b.addEventListener("input", function () {
      noteDirty1017 = true;
      /* Round 13671 (w9-notes): the first edit of a note longer than the limit is where it is cut'''

MARK_C = '''    b.value = (key && typeof notes[key] === "string") ? notes[key] : "";
    notePainted14453 = b.value;'''
ADD_C = '''    b.value = (key && typeof notes[key] === "string") ? notes[key] : "";
    notePainted14453 = b.value;
    noteDirty1017 = false;'''

MARK_D = '''      if (nb1017 && nb1017.value === notePainted14453 && nb1017.value !== incoming14453) renderNotes();'''
ADD_D = '''      if (nb1017 && !noteDirty1017 && nb1017.value === notePainted14453 && nb1017.value !== incoming14453) renderNotes();'''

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
for mark, add in [(MARK_A, ADD_A), (MARK_B, ADD_B), (MARK_C, ADD_C), (MARK_D, ADD_D)]:
    if add in s:
        print('prep: already applied: ' + mark.strip()[:40]); continue
    n = s.count(mark)
    if n != 1:
        raise SystemExit('prep: anchor appears %d times, expected 1: %r' % (n, mark.strip()[:70]))
    s = s.replace(mark, add, 1)
open(p, 'w', encoding='utf-8', newline='\n').write(s)
subprocess.run(['node', '--check', p], cwd=cwd, check=True)
print('prep: a typed note says it is a draft in ' + base_b1)

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16160' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16160.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16160')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', NOTE, INDEX, PREP, LAND, base_b1]  # the guard is only --test; this round does not change it
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
