#!/usr/bin/env python3
"""Round 16346 (w15): the undo of a queue removal puts the row back in the store, not only on the screen."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round15043-search-summary-follows-a-queue-undo.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16346.py', 'patch-module-16346.py', 'scripts/land-16346.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

MARK1 = '  function libDroppedFresh7472(id) { var atD7472 = libDropped7472[id]; return typeof atD7472 === "number" && Date.now() - atD7472 < 15000; }'
ADD1 = '''  /* Round 16346 (w15): the undo of a removal clears the mark, but the store still carries the mark the removal wrote, and
     the merge re-applies it from there before it reads it - so a queue row the undo put back was dropped again on the way
     out: the row drew, the summary counted it, and a reload lost it. A revived row is one this tab holds now, and it wins
     over a stored mark for the same fifteen seconds the marks live. */
  var libRevived7472 = {};
  function libRevive7472(ids) { for (var iV7472 = 0; iV7472 < (ids || []).length; iV7472++) { if (ids[iV7472]) libRevived7472[ids[iV7472]] = Date.now(); } }
  function libRevivedFresh7472(id) { var atV7472 = libRevived7472[id]; return typeof atV7472 === "number" && Date.now() - atV7472 < 15000; }
  function libDroppedFresh7472(id) { if (libRevivedFresh7472(id)) return false; var atD7472 = libDropped7472[id]; return typeof atD7472 === "number" && Date.now() - atD7472 < 15000; }'''

MARK2 = '      libDropClear7472([item.id]);\n      lib.queue = backW30; qPos = snapP; qAfter = snapA; saveLib();'
ADD2 = '      libDropClear7472([item.id]);\n      /* Round 16346 (w15): the row is back in this tab, so the mark the removal left in the store must not take it again. */\n      libRevive7472([item.id]);\n      lib.queue = backW30; qPos = snapP; qAfter = snapA; saveLib();'

MARK3 = '''      if (lib.queue.map(function (x) { return x.id; }).join(",") !== backW30.map(function (x) { return x.id; }).join(",")) {
        lib.queue = backW30.slice(); saveLib();
      }'''
ADD3 = MARK3 + '''
      /* Round 16346 (w15): the search line is recounted by the removal's own refresh (15017), and the undo's repaint is the
         queue's, which never runs it - measured once in a landing's guard pool: after Undo the line came back empty over
         three rows and a full store. The same refresh runs here, after the repaint that follows, so the line names the rows
         the undo put back. */
      try { setTimeout(function () { if (typeof window.__vpSearchAfterRemove15017 === "function") window.__vpSearchAfterRemove15017(); }, 0); } catch (eS16346) {}'''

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
if 'libRevived7472' in s:
    print('prep: the undo already revives the row')
else:
    for mark, add, name in ((MARK1, ADD1, 'dropped mark'), (MARK2, ADD2, 'queue undo'), (MARK3, ADD3, 'undo refresh')):
        n = s.count(mark)
        if n != 1:
            raise SystemExit('prep: the %s anchor appears %d times, expected 1' % (name, n))
        s = s.replace(mark, add, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('prep: the undo keeps the row in ' + base_b1)
subprocess.run(['node', '--check', p], cwd=cwd, check=True)

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16346' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16346.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16346')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', NOTE, INDEX, PREP, LAND, base_b1]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
