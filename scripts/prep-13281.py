#!/usr/bin/env python3
"""Round 13281 (w15): a note-only measurement round - what containment would have to shrink, and why it does not work here.

Nothing in the app changes. The round writes down a negative result: the forced-recalc count during a cold boot is 480 with
425 forced and 3,178 ms of forced time at 10,000 favourites, 353 elements restyled per pass on an 11,755-node page; the
13161 regression (w17's splitTail clamp split) accounts for about 360 of those passes, measured by neutralising it rather
than assuming (107 / 61 / 1,884 ms); and two containment boundaries on the four library lists both fail - contain: layout
style no help and slightly worse on time, content-visibility: auto about 15% off the forced time with no change to the count
and at the price of guessing intrinsic sizes in a page that measures its own rows. After 13283 removes the regression what
is left is 61 passes at about 31 ms against 54 at 1,375 ms on 196ef7e4: the remaining count is the page's historical cost,
not a second defect.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13281.py', 'scripts/patch-13281.py', 'scripts/land-13281.sh'

# The prep fetches and resets FIRST, so the base it prints is the base it applied to.
subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)

cur_html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
named = set(re.findall(r'app-\d+\.[0-9a-f]{10}\.js', cur_html))
for f in sorted(os.listdir(cwd)):
    if not re.fullmatch(r'app-\d+\.[0-9a-f]{10}\.js', f) or f in named:
        continue
    # only an UNTRACKED leftover is ours to delete: the base's own bundles are tracked, and deleting one is how a lane lost
    # app-3, app-4 and app-5 and had check-bundles report all three missing.
    tracked = subprocess.run(['git', 'ls-files', '--error-unmatch', f], cwd=cwd, capture_output=True).returncode == 0
    if tracked:
        continue
    os.remove(os.path.join(cwd, f))
    print('prep: removed the untracked bundle index.html does not name: ' + f)

base_pkg = json.loads(run(['git', 'show', 'HEAD:package.json']))
major, minor, _patch = (int(x) for x in re.findall(r'\d+', base_pkg['version'])[:3])
version = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
pkg_text = open(os.path.join(cwd, PKG), encoding='utf-8').read()
if '"version": "%s"' % version not in pkg_text:
    pkg_text = re.sub(r'("version":\s*")[^"]*(")', lambda m: m.group(1) + version + m.group(2), pkg_text, count=1)
    json.loads(pkg_text)
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg_text)
key = lambda v: tuple(int(x) for x in re.findall(r'\d+', v)[:3])
if key(version) <= key(base_pkg['version']):
    raise SystemExit('prep: %s is not ahead of the base %s - refusing rather than writing a version backwards' % (version, base_pkg['version']))
if json.loads(open(os.path.join(cwd, PKG), encoding='utf-8').read())['version'] != version:
    raise SystemExit('prep: package.json does not read the version this prep wrote')
print('prep: package.json carries %s, one step above the base %s' % (version, base_pkg['version']))

ROW = '| 13281 | w15 | 2026-12-22 | Round 13281 (w15): containment is the wrong word for the library lists - measured |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13281 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13281 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13281' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13281.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13281')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13281' in note:
    idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
    n = len([l for l in note.split('\n') if l.startswith('## ')])
    idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(n) + m.group(2), idx)
    if idx2 != idx:
        open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
    print('prep: lane note row says %d sections' % n)

files = [NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND]
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete')
print('patch ' + PATCH)
