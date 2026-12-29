#!/usr/bin/env python3
"""Round 15347 (w15): the search headline names the unit it counts - "Showing 3 of 5 videos"."""
import os, re, subprocess, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()
GUARD = 'tests/round15347-the-search-headline-names-the-unit-it-counts.browser.cjs'
NOTE, INDEX = 'docs/lane-notes/w15.md', 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-15347.py', 'patch-module-15347.py', 'scripts/land-15347.sh'
B1_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

KEY_ANCHOR = '''  "Showing {a} of {m}": ["{m} में से {a} दिख रहे हैं", "{m} માંથી {a} દેખાય છે"],'''
KEY_ADD = KEY_ANCHOR + '''
  /* Round 15347 (w15): the headline counts videos (round 9872) and the parts count rows, so the sentence has to
     say which it counts - "Showing 3 of 5" sat over five drawn rows and read as a row count that did not add up. */
  "Showing {a} of {m} videos": ["{m} में से {a} वीडियो", "{m} માંથી {a} વીડિયો"],
  "Showing {a} of {m} video": ["{m} में से {a} वीडियो", "{m} માંથી {a} વીડિયો"],'''

OLD = '''T("Showing {a} of {m}").replace("{a}", String(Object.keys(shownIds9872).length)).replace("{m}", String(Object.keys(totalIds9872).length))'''
NEW = '''T(Object.keys(totalIds9872).length === 1 ? "Showing {a} of {m} video" : "Showing {a} of {m} videos").replace("{a}", String(Object.keys(shownIds9872).length)).replace("{m}", String(Object.keys(totalIds9872).length))'''

WORD_GUARDS = [
    'tests/round10288-a-scope-with-no-match-points-at-the-way-out.browser.cjs',
    'tests/round12565-lane13-search-finds-rows-across-the-lists-and-clears-back.browser.cjs',
    'tests/round12566-lane13-a-scoped-search-offers-the-way.browser.cjs',
    'tests/round12569-lane13-a-filter-dead-end.browser.cjs',
    'tests/round14423-a-search-and-a-filter-together-print-the-numbers-on-the-screen.browser.cjs',
]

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

def edit(name, pairs):
    p = os.path.join(cwd, name)
    s = open(p, encoding='utf-8').read()
    for anchor, add in pairs:
        if add in s:
            continue
        if s.count(anchor) != 1:
            if any(l.strip() and l.strip() in s for l in add.split('\n')):
                continue
            raise SystemExit('prep: an anchor is in %s %d times, expected 1: %r' % (name, s.count(anchor), anchor[:70]))
        s = s.replace(anchor, add, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)

edit(base_b1, [(KEY_ANCHOR, KEY_ADD), (OLD, NEW)])
print('prep: the headline names the unit it counts in ' + base_b1)

for g in WORD_GUARDS:
    p = os.path.join(cwd, g)
    s = open(p, encoding='utf-8').read()
    s2 = re.sub(r'(Showing \d+ of \d+)( · )', r'\1 videos\2', s)
    if s2 != s:
        open(p, 'w', encoding='utf-8', newline='\n').write(s2)
        print('prep: ' + g + ' expects the unit word')
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)

subprocess.run(['node', 'scripts/vp-relink.cjs', base_b1], cwd=cwd, check=True, capture_output=True)
page = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
new_b1 = B1_RE.search(page).group(0)
print('prep: index.html names ' + new_b1)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 15347' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-15347.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note); print('prep: the lane note carries round 15347')
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2); print('prep: lane note row says %d sections' % cnt)

files = ['index.html', new_b1, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, PREP, LAND, base_b1] + WORD_GUARDS
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files, cwd=cwd, check=True)
print('base ' + base); print('files ' + ' '.join(files))
print('delete ' + (base_b1 if base_b1 != new_b1 else '')); print('patch ' + PATCH)
