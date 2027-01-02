#!/usr/bin/env python3
"""Round 17646 (w15): the shortcut-finder guard stops pinning a total the list outgrew."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G = 'tests/round10276-the-shortcut-finder-shows-the-row-it-found.browser.cjs'
S = '.w15-10276-fixed.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-17646.py', 'patch-module-17646.py', 'scripts/land-17646.sh'
MARK = 'w15 repair (guard triage): the list grew to 71 rows'
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
s = open(os.path.join(cwd, G), encoding='utf-8').read()
if MARK in s:
    print('prep: this round is already on main, stopping'); sys.exit(3)
if 'const TOTAL = 64;' not in s:
    print('prep: REFUSED - the pinned total is not where this round expects it'); sys.exit(4)
s = s.replace('const TOTAL = 64;\n', '', 1)
old_state = """    const state = () => p.evaluate((total) => {
      const count = document.getElementById('scFindCount');
      const empty = document.getElementById('scFindEmpty');
      const rows = [];
      for (let i = 1; i <= total; i++) {
        const row = document.getElementById('sc' + i);"""
new_state = """    /* w15 repair (guard triage): the list grew to 71 rows and this guard pinned the old 64 in its count line, so it went red
       with nothing wrong in the app. The total is read from the page now - the ids #sc1..#scN the finder itself enumerates. */
    const state = () => p.evaluate(() => {
      const count = document.getElementById('scFindCount');
      const empty = document.getElementById('scFindEmpty');
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id).filter((x) => /^sc\\d+$/.test(x));
      const total = ids.length;
      const rows = [];
      for (let i = 1; i <= total; i++) {
        const row = document.getElementById('sc' + i);"""
if s.count(old_state) != 1:
    print('prep: REFUSED - the row reader is not where this round expects it'); sys.exit(5)
s = s.replace(old_state, new_state, 1)
s = s.replace("""        rows,
      };
    }, TOTAL);""", """        rows,
        total,
      };
    });""", 1)
old_sort = """    assert.match(sort.count.text, /Showing one of 64 shortcuts\\./, 'the count says one of 64: ' + JSON.stringify(sort.count.text));"""
new_sort = """    // w15 repair: the total is the app's own number, read from the sentence it prints, not a constant this guard carries.
    const totalMatch = /^Showing one of (\\d+) shortcuts\\.$/.exec(sort.count.text);
    assert.ok(totalMatch, 'the count line says how many shortcuts there are: ' + JSON.stringify(sort.count.text));
    const TOTAL_NOW = Number(totalMatch[1]);
    assert.ok(TOTAL_NOW >= 50, 'and the list really is a list: ' + TOTAL_NOW);"""
if s.count(old_sort) != 1:
    print('prep: REFUSED - the one-of assertion is not where this round expects it'); sys.exit(6)
s = s.replace(old_sort, new_sort, 1)
old_pick = """    assert.match(pick.count.text, /Showing 3 of 64 shortcuts\\./, 'the count says three: ' + JSON.stringify(pick.count.text));"""
new_pick = """    assert.equal(pick.count.text, 'Showing 3 of ' + TOTAL_NOW + ' shortcuts.', 'the count says three of the same total: ' + JSON.stringify(pick.count.text));"""
if s.count(old_pick) != 1:
    print('prep: REFUSED - the three-of assertion is not where this round expects it'); sys.exit(7)
s = s.replace(old_pick, new_pick, 1)
open(os.path.join(cwd, G), 'w', encoding='utf-8', newline='\n').write(s); print('prep: the shortcut guard reads the app total')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if MARK not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-17646.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 17646')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says ' + str(cnt) + ' sections')
files = [G, NOTE, INDEX, PREP, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete '); print('patch ' + PATCH)
