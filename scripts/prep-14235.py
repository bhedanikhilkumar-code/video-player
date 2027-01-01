#!/usr/bin/env python3
"""Round 14235 (downloader): a full offline shelf refuses in words, gives a copy up, takes a new file, and clears.

Tooling round: a guard and a lane note. Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the
round, so every step checks the tree first and does nothing when its change is already there.

    python3 scripts/prep-14235.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14235'
G = 'tests/round14235-a-full-shelf-removes-and-clears.browser.cjs'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


note = read('docs/lane-notes/downloader.md')
if '## Round 14235 (downloader lane)' not in note:
    section = '''
## Round 14235 (downloader lane): a full offline shelf, driven

The shelf promises "Up to 20 files, 100 MB each and 250 MB total", 13732 made the refusal name the limit it refused for, and 10508 measured
the count line. What nobody had driven is the shelf once it is **full**: the twenty-first file refused, a copy removed from a full shelf, a
new file taken in the freed place, and clear-all from twenty. Every one of those is a place where a full shelf could leave a person stuck
with twenty copies and no way to change them.

Measured on 2026-12-25, and it all holds: twenty in one pick reads "Offline files: 20 · 40 KB of 250 MB" with clear-all offered; the
twenty-first is refused with "The shelf holds 20 files at most and it already holds 20. Remove a copy and try again. Originals are
unchanged." and nothing is added; removing one copy says "Offline copy removed." and leaves 19 · 38 KB; the next file is taken and the
shelf reads 20 again; clear-all from twenty says "All offline copies removed. The original files are still on your device.", drops the rows
and the count line, and hides the clear-all control.

Two instrument traps, both hit while measuring and both avoided in the guard:

  - the shelf asks with the app's **own** confirm (`window.vpConfirm`, a modal in the page), not a browser dialog. A run that clicks the
    row's Remove and waits for a browser dialog measures a cancelled removal, and that is exactly what two of my runs reported before I
    read the handler;
  - the row's delete chip is the third chip in the row (open, export, remove), and the first `button` in a row is not it.

Guard: `tests/round14235-a-full-shelf-removes-and-clears.browser.cjs` - twenty clips, the twenty-first refused in words, one copy removed
through the app's own confirm, one file taken in its place, then clear-all. Red with the shelf's cap raised from 20 to 21 ("the refused file
must not be added: ... rows 21"), green on main. Tooling round: no app change, no version.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# rounds/NUMBERS.md is the lander's - it writes the row, and a lane that carries the file rewrites rows other lanes landed after it.
FILES = ['scripts/prep-14235.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md', G]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14235.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
