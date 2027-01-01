#!/usr/bin/env python3
"""Round 14106 (downloader): the finder's link-panel sentences are translated too.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there. Bundle names are derived from the tree, never carried in from an
older base.

    python3 scripts/prep-14106.py [ROOT]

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
N = '14106'

ROWS = [
    ("Load video", "वीडियो लोड करें", "વીડિયો લોડ કરો"),
    ("Clear the link", "लिंक साफ़ करें", "લિંક સાફ કરો"),
    ("Clean the link", "लिंक साफ़-सुथरा करें", "લિંક સાફસૂથરી કરો"),
    ("Open in Downloader", "डाउनलोडर में खोलें", "ડાઉનલોડરમાં ખોલો"),
]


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


# 1. the four sentences the finder now carries, in the dictionary that translates the page
b1, _ = named('1')
t1 = read(b1)
missing = [r for r in ROWS if 'TR_MSG["%s"]' % r[0] not in t1]
if missing:
    anchor = '  TR_MSG["Container:"]'
    if anchor not in t1:
        raise SystemExit('prep: no TR_MSG row to anchor the new translations on')
    end = t1.index('\n', t1.index(anchor))
    block = ('\n  /* Round 14106 (downloader): the sentences round 14066 put in the finder for the link panel, in the three languages\n'
             '     the app speaks. A finder entry a person cannot read in their own language is half a finder entry, and round 468\n'
             '     says so - measured: it listed Load video, Clear the link, Clean the link and Open in Downloader as names without a row. */\n'
             + '\n'.join('  TR_MSG["%s"] = ["%s", "%s"];' % r for r in missing))
    t1 = t1[:end] + block + t1[end:]
    write(b1, t1)
    print('prep: %d translation row(s) added' % len(missing))
else:
    print('prep: the translations are already there')

# 2. the lane note, the index row, the version
note = read('docs/lane-notes/downloader.md')
if '## Round 14106 (downloader lane)' not in note:
    section = '''
## Round 14106 (downloader lane): the finder's link-panel sentences are translated

Round 14066 put six entries in the finder for the link panel. Two of those sentences ("Add to queue", "Paste a link") already had
rows in the dictionary; the other four did not, and `tests/round468-tr-names` said so as soon as the sweep reached it: "names without
a TR_MSG row: Load video, Clear the link, Clean the link, Open in Downloader". A finder entry that answers in English only is half an
entry for a person reading the app in Hindi or Gujarati.

Four `TR_MSG` rows are added in app-1, where the dictionary lives: Load video, Clear the link, Clean the link and Open in Downloader,
each with its Hindi and Gujarati sentence.

The guard is `tests/round14106-the-finder-sentences-are-translated.test.cjs`: it reads the six link-panel entries out of `FEATS` in
the page the app serves, takes each one's sentence, and requires a `TR_MSG` row for it - so it cannot go stale the way a hand-written
list of names would, and it covers the two sentences that already had rows as well as the four this round adds.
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
    named_now = {named('1')[0], named('2')[0]}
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
for prefix in ('1', '2'):
    tree_name, _head = named(prefix)
    if carries_its_content(tree_name):
        continue
    subprocess.run(['node', 'scripts/vp-relink.cjs', tree_name], cwd=ROOT, check=True)
subprocess.run(['sh', 'scripts/check-bundles.sh'], cwd=ROOT, check=True)
subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# 4. the plan
new1, head1 = named('1')
new2, head2 = named('2')
FILES = ['index.html', new1, new2, 'package.json', 'rounds/NUMBERS.md', 'scripts/bundles.manifest',
         'scripts/prep-14106.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md',
         'tests/round14106-the-finder-sentences-are-translated.test.cjs']
GONE = [n for n in (head1, head2) if n and n not in (new1, new2)]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14106.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md',
                '--declarations-only', 'package.json', module, base] + FILES + GONE + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(GONE))
print('patch ' + module)
