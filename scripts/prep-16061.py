#!/usr/bin/env python3
"""Round 16061 (w15): a row another tab added stays removed when this tab removes it."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round16061-the-second-tabs-remove-takes-the-row-out.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16061.py', 'patch-module-16061.py', 'scripts/land-16061.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

MARK_A = '  var libWrote7472 = {};'
ADD_A = MARK_A + '''
  /* Round 16061 (w15): a row another tab added and this tab then removed came back before the removal was written -
     the merge repairs a row it cannot see in this tab's copy and never had in its baseline, and the toast had already
     said "Removed". A deliberate removal says so here, the way libWroteDrop7472 does for a row this tab wrote. */
  var libDropped7472 = {};
  function libDropMark7472(ids) {
    for (var iD7472 = 0; iD7472 < (ids || []).length; iD7472++) { if (ids[iD7472]) libDropped7472[ids[iD7472]] = Date.now(); }
  }
  function libDroppedFresh7472(id) { var atD7472 = libDropped7472[id]; return typeof atD7472 === "number" && Date.now() - atD7472 < 15000; }
  function libDropClear7472(ids) { for (var iC7472 = 0; iC7472 < (ids || []).length; iC7472++) { delete libDropped7472[ids[iC7472]]; } }
  /* Round 16061 (w15): the marks ride with the save, so the tab that still holds the row hears that it went. */
  function libDropPayload7472() {
    var outD7472 = {}, nowD7472 = Date.now();
    Object.keys(libDropped7472).forEach(function (idD7472) { if (nowD7472 - libDropped7472[idD7472] < 15000) outD7472[idD7472] = libDropped7472[idD7472]; });
    return outD7472;
  }'''

MARK_B = '''      return kept7472;
    }
    var ids = [];'''
ADD_B = '''      return kept7472.filter(function (x) { return !(x && x.id && libDroppedFresh7472(x.id)); });
    }
    var ids = [];'''

MARK_C = '''    return ids.map(function (id) {
      var c = curRow[id], s = storedRow[id];'''
ADD_C = '''    return ids.filter(function (id) { return !libDroppedFresh7472(id); }).map(function (id) {
      var c = curRow[id], s = storedRow[id];'''

MARK_D = '''      if (typeof libWroteDrop7472 === "function") libWroteDrop7472([item.id]);'''
ADD_D = MARK_D + '''
      /* Round 16061 (w15): the merge has to hear that this row went on purpose, or a row another tab added is repaired back. */
      libDropMark7472([item.id]);'''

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
MARK_E = '''      var o = JSON.parse(e.newValue); if (!o || typeof o !== "object") return;'''
ADD_E = MARK_E + '''
      /* Round 16061 (w15): the copy says which rows the other tab removed on purpose - take the marks before the merge
         below, or this tab repairs the row back and the removal never reaches the store. */
      if (o.dropped7472 && typeof o.dropped7472 === "object") libDropMark7472(Object.keys(o.dropped7472));'''

MARK_F = '''          localStorage.setItem(LIB_KEY, mergedRaw7472);'''
ADD_F = '''          var dropF7472 = libDropPayload7472();
          if (Object.keys(dropF7472).length) { merged7472.dropped7472 = dropF7472; mergedRaw7472 = JSON.stringify(merged7472); }
          localStorage.setItem(LIB_KEY, mergedRaw7472);'''

MARK_G = '''      localStorage.setItem(LIB_KEY, JSON.stringify(lib));'''
ADD_G = '''      var dropG7472 = libDropPayload7472();
      if (Object.keys(dropG7472).length) lib.dropped7472 = dropG7472;
      localStorage.setItem(LIB_KEY, JSON.stringify(lib));'''

MARK_H = '''      try { raw7472 = localStorage.getItem(LIB_KEY); stored7472 = raw7472 ? JSON.parse(raw7472) : null; } catch (eS7472) { stored7472 = null; }'''
ADD_H = MARK_H + '''
      /* Round 16061 (w15): the marks a tab left in the store say which rows went on purpose - the next save from any tab
         has to hear them, or it repairs the removed row back before the marks are ever read. */
      if (stored7472 && stored7472.dropped7472 && typeof stored7472.dropped7472 === "object") libDropMark7472(Object.keys(stored7472.dropped7472));'''

MARK_I = '''      lib.queue = backW30; qPos = snapP; qAfter = snapA; saveLib();'''
ADD_I = '''      /* Round 16061 (w15): the undo puts the row back, so the mark that said it went has to go with it. */
      libDropClear7472([item.id]);
      lib.queue = backW30; qPos = snapP; qAfter = snapA; saveLib();'''

for mark, add in [(MARK_A, ADD_A), (MARK_B, ADD_B), (MARK_C, ADD_C), (MARK_D, ADD_D), (MARK_E, ADD_E), (MARK_F, ADD_F), (MARK_G, ADD_G), (MARK_H, ADD_H), (MARK_I, ADD_I)]:
    if add in s:
        print('prep: already applied: ' + mark.strip()[:40]); continue
    n = s.count(mark)
    if n != 1:
        raise SystemExit('prep: anchor appears %d times, expected 1: %r' % (n, mark.strip()[:60]))
    s = s.replace(mark, add, 1)
open(p, 'w', encoding='utf-8', newline='\n').write(s)
subprocess.run(['node', '--check', p], cwd=cwd, check=True)
print('prep: the merge hears a deliberate removal in ' + base_b1)

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16061' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16061.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16061')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, LAND, base_b1]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
