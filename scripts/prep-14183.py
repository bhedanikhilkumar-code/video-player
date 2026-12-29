#!/usr/bin/env python3
"""Round 14183 (w15): re-apply the open-a-card fix onto the tree it is given and print the plan land.py's --prep reads."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round14183-open-does-not-repaint-the-library.browser.cjs'
NOTE, INDEX, NUMBERS = 'docs/lane-notes/w15.md', 'docs/lane-notes.md', 'rounds/NUMBERS.md'
PREP, PATCH, LAND = 'scripts/prep-14183.py', 'scripts/patch-14183.py', 'scripts/land-14183.sh'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')
OLD = '    var okH9409 = saveLib(); renderLib(); fetchTitle(id);\n'
NEW = '''    /* Round 14183 (w15): opening a card repainted the whole library to add one row to Recently watched. Measured on
       the tip: one open made 1,623 insertions, 1,325 of them into favourites, Watch later and the queue, which cannot
       have changed - the lists are rebuilt because the call is renderLib, not because anything they show moved. What an
       open does change is history (a row arrives, and at the cap a row leaves) and the queue (its row marks what is
       playing), so those two are painted and the finished-count line and the day headings are written directly. */
    var okH9409 = saveLib();
    paintHist11358(typeof markUpToAction473 === "function" ? markUpToAction473 : null);
    paintQueue12471();
    if (typeof histFinRender === "function") histFinRender();
    if (typeof paintHistDays === "function") paintHistDays();
    fetchTitle(id);
'''
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD']); print('prep: reset to origin/main at ' + base)
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
p = os.path.join(cwd, base_bundle)
s = open(p, encoding='utf-8').read()
if s.count(OLD) != 1:
    raise SystemExit('prep: the addHistory anchor is in %s %d times, expected 1' % (base_bundle, s.count(OLD)))
open(p, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW, 1))
subprocess.run(['node', '--check', p], cwd=cwd, check=True)
print('prep: addHistory paints history, not the library, in ' + base_bundle)
for f in sorted(os.listdir(cwd)):
    if BUNDLE_RE.fullmatch(f) and f != base_bundle:
        os.remove(os.path.join(cwd, f)); print('prep: removed the bundle index.html does not name: ' + f)
subprocess.run(['node', 'scripts/vp-relink.cjs', base_bundle], cwd=cwd, check=True, capture_output=True)
new_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)
print('prep: index.html names ' + new_bundle)
# The lander writes the version at commit time, but its own check refuses a tree whose version equals its base's ("a merge
# whose version equals its base's can never be released"), and this claim carries no version of its own. So the prep writes
# the bump: minor + 1, and a major roll at .9 - 84.3.0 becomes 84.4.0 on this base.
PKG = 'package.json'
pkg = open(os.path.join(cwd, PKG), encoding='utf-8').read()
mv = re.search(r'"version":\s*"(\d+)\.(\d+)\.(\d+)"', pkg)
if not mv:
    raise SystemExit('prep: package.json carries no version to bump')
maj, mi = int(mv.group(1)), int(mv.group(2)) + 1
if mi > 9:
    maj, mi = maj + 1, 0
version = '%d.%d.0' % (maj, mi)
pkg2 = re.sub(r'("version":\s*")\d+\.\d+\.\d+(")', lambda m: m.group(1) + version + m.group(2), pkg, count=1)
if pkg2 != pkg:
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg2)
print('prep: package.json carries ' + version + ' (was ' + mv.group(0).split('"')[3] + ')')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 14183' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-14183.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 14183')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)
# rounds/NUMBERS.md is the landing's own: it writes the row and carries it on the last commit, so a prep that writes it
# leaves the tree with a changed path the landing does not carry and the landing aborts before committing. Left alone.
files = ['index.html', new_bundle, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, NUMBERS, PREP, PATCH, LAND, 'package.json']
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [base_bundle], cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files)); print('delete ' + base_bundle); print('patch ' + PATCH)
