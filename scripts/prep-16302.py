#!/usr/bin/env python3
"""Round 16302 (w15): the history cap comes back when the word is cleared; two guards follow their sentences."""
import os, re, shutil, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
G15124 = 'tests/round15124-the-history-cap-line-says-where-the-older-rows-are.browser.cjs'
G14852 = 'tests/round14852-the-settings-export-carries-no-list-rows.browser.cjs'
S15124, S14852 = '.w15-guard-15124.cjs', '.w15-guard-14852.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-16302.py', 'patch-module-16302.py', 'scripts/land-16302.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

MARK = '      histHeldDrawn395 = "";\n      if (typeof histHeldOffer395 === "function") histHeldOffer395();'
ADD = '''      /* Round 16302 (w15): the way back had no repaint. A word that only matches rows the cap set aside draws them through
         the Show them chip; clearing the box emptied the drawn set but left those rows and their "older entry" marks on
         screen, so the cap stopped being a cap the moment it was used. The way back repaints the list it had grown, which
         is the cap's own rows - the way in still paints nothing, which is what round 15399 measured. */
      var wasDrawn16302 = histHeldDrawn395;
      histHeldDrawn395 = "";
      if (typeof histHeldOffer395 === "function") histHeldOffer395();
      if (!hasWord && wasDrawn16302) { try { paintHist11358(function () {}); if (typeof paintHistDays === "function") paintHistDays(); applyLibSearch(); } catch (eR16302) {} }'''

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
if 'wasDrawn16302' in s:
    print('prep: the way back already repaints')
else:
    n = s.count(MARK)
    if n != 1:
        raise SystemExit('prep: the crossing anchor appears %d times, expected 1' % n)
    s = s.replace(MARK, ADD, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('prep: the cap comes back when the word is cleared in ' + base_b1)
subprocess.run(['node', '--check', p], cwd=cwd, check=True)

shutil.copyfile(os.path.join(cwd, S15124), os.path.join(cwd, G15124))
shutil.copyfile(os.path.join(cwd, S14852), os.path.join(cwd, G14852))
for g in (G15124, G14852):
    subprocess.run(['node', '--check', g], cwd=cwd, check=True)
print('prep: both guards are in place')

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 16302' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-16302.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 16302')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', G15124, G14852, NOTE, INDEX, PREP, LAND, base_b1]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
