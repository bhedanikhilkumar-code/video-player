#!/usr/bin/env python3
"""Round 14066 (downloader): the link panel's controls are in the feature finder.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there. Bundle names are derived from the tree (index.html and
HEAD:index.html), never carried in from an older base.

    python3 scripts/prep-14066.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, the bundles it retires, and the module path.
"""
import glob
import hashlib
import json
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14066'

ENTRIES = '''      /* Round 14066 (downloader): the six controls on the link panel. Measured with tests/round9164: the finder's own table
         has no entry for any of them and the panel is not inside a target, so a person who searches the finder for "queue" or
         "load video" could not reach them at all. Each row is the sentence a reader would search for, the words they might use,
         and the control it lands on. */
      ["Load video", "load video play open a link fetch download start", "#loadBtn"],
      ["Add to queue", "queue add to queue batch list links", "#queueBtn"],
      ["Paste a link", "paste link clipboard from the clipboard", "#pasteLinkBtn"],
      ["Clear the link", "clear link empty the box start again", "#clearLinkBtn"],
      ["Clean the link", "clean link tidy shorten youtube tracking parameters keep the start time", "#cleanLinkBtn"],
      ["Open in Downloader", "open in downloader handoff send this link to the downloader", "#dlHandoffBtn"],
'''


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


def once(text, old, new, label):
    if text.count(old) != 1:
        raise SystemExit('prep: %s: expected one anchor, found %d' % (label, text.count(old)))
    return text.replace(old, new)


def named(prefix):
    tree = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, read('index.html'))
    head_html = subprocess.run(['git', 'show', 'HEAD:index.html'], cwd=ROOT, capture_output=True, text=True).stdout
    head = re.search(r'app-%s\.[0-9a-f]{10}\.js' % prefix, head_html)
    if not tree:
        raise SystemExit('prep: index.html names no app-%s bundle' % prefix)
    return tree.group(0), (head.group(0) if head else None)


# 1. the finder table itself - FEATS in app-4, which is what the finder searches and what round 9164 reads
b4, _ = named('4')
src = read(b4)
if '"#loadBtn"' not in src:
    anchor = '    var FEATS = [\n'
    if src.count(anchor) != 1:
        raise SystemExit('prep: the finder table is not where it was')
    src = src.replace(anchor, anchor + ENTRIES, 1)
    write(b4, src)
    print('prep: %s lists the link panel in the finder' % b4)
else:
    print('prep: the finder already lists the link panel')

# 2. the lane note, the index row, the version
note = read('docs/lane-notes/downloader.md')
if '## Round 14066 (downloader lane)' not in note:
    section = '''
## Round 14066 (downloader lane): the link panel is in the feature finder

Measured with `tests/round9164-every-control-is-reachable.browser.cjs` on ba608222: eleven controls on the page were unreachable
from the feature finder with nothing explaining them, and six of them are the link panel's - `loadBtn` ("Load video"), `queueBtn`
("+ Add to queue"), `pasteLinkBtn` ("Paste"), `clearLinkBtn`, `cleanLinkBtn` and `dlHandoffBtn` ("Open in Downloader"). The finder's
only downloader target is `#dl`, and the link panel is not inside it, so the one search the page offers could not reach the panel's
own buttons at all.

The finder table is `FEATS` in app-4: triples of the sentence a person would search for, the words they might use, and the control
it lands on. That is the table round 9164 reads and the one the finder searches. app-1 also carries a four-element table of the same
controls with Hindi and Gujarati rows; that table is not what makes a control reachable, and entries added there change nothing in
9164 - measured, because that is the first thing this round tried.

The second trap is inside the guard: it reads the sentence with a 60-character limit. The first entry written for Clean link was
"Clean the link: keep the video and its start time, drop the rest" - 66 characters - so 9164 never saw it, the control stayed
unreachable, and the only clue was the control still being in its list. The entry reads "Clean the link" and the explanation travels
in the search words instead.

The other five controls 9164 names are not this lane's: `secAllClose` (the close button of the collapse-all dialog), `laterNudgeGo`
and `laterNudgeX` (the later nudge chip) and the two offline repair controls (`offlineFixNow342`, `offlineStaleDismiss13266`, which
went to w9). They stay red in 9164 until their owners either give them finder entries or declare them in
`tests/finder-gaps-allow.cjs` with a reason.

The guard is `tests/round14066-the-link-panel-is-in-the-finder.test.cjs`: it reads the page the app actually serves, checks each of
the six controls still exists in it, and checks each one is named by a finder entry - so it goes red when a control loses its entry
and when an entry is written for a control that no longer exists.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

pkg = json.loads(read('package.json'))
base_pkg = json.loads(subprocess.run(['git', 'show', 'HEAD:package.json'], cwd=ROOT, capture_output=True, text=True).stdout)


def step(v):
    major, minor = int(v.split('.')[0]), int(v.split('.')[1]) + 1
    if minor > 9:
        major, minor = major + 1, 0
    return '%d.%d.0' % (major, minor)


want = step(base_pkg['version'])
if pkg['version'] != want:
    write('package.json', read('package.json').replace('"version": "%s"' % pkg['version'], '"version": "%s"' % want, 1))
    print('prep: package.json %s -> %s' % (pkg['version'], want))
else:
    print('prep: package.json is already %s' % want)


# 3. relink and check
def drop_orphan_bundles():
    named_now = {named('1')[0], named('2')[0], named('4')[0]}
    tracked = set(subprocess.run(['git', 'ls-tree', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.split())
    for f in sorted(glob.glob(os.path.join(ROOT, 'app-*.js'))):
        base = os.path.basename(f)
        if base not in named_now and base not in tracked:
            os.remove(f)
            print('prep: removed the orphan bundle %s' % base)


def carries_its_content(name):
    with open(os.path.join(ROOT, name), 'rb') as fh:
        return hashlib.sha1(fh.read()).hexdigest()[:10] == name.split('.')[-2]


drop_orphan_bundles()
for prefix in ('1', '2', '4'):
    tree_name, _head = named(prefix)
    if carries_its_content(tree_name):
        continue
    subprocess.run(['node', 'scripts/vp-relink.cjs', tree_name], cwd=ROOT, check=True)
subprocess.run(['sh', 'scripts/check-bundles.sh'], cwd=ROOT, check=True)
subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)
subprocess.run(['node', 'tests/round9203-every-store-is-cleared-or-kept-on-purpose.test.cjs'], cwd=ROOT, check=True)

# 4. the plan
new1, head1 = named('1')
new2, head2 = named('2')
new4, head4 = named('4')
FILES = ['index.html', new1, new2, new4, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
         'scripts/prep-14066.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round14066-the-link-panel-is-in-the-finder.test.cjs']
GONE = [n for n in (head1, head2, head4) if n and n not in (new1, new2, new4)]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14066.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                '--declarations-only', 'package.json', module, base] + FILES + GONE + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(GONE))
print('patch ' + module)
