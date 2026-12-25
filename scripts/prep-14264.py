#!/usr/bin/env python3
"""Round 14264 (downloader): the recent-downloads card survives a reload, keeps its order, and Clear really clears.

Tooling round: a guard and a lane note. Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the
round, so every step checks the tree first and does nothing when its change is already there.

    python3 scripts/prep-14264.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14264'
G = 'tests/round14264-the-recent-downloads-survive-a-reload.browser.cjs'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


note = read('docs/lane-notes/downloader.md')
if '## Round 14264 (downloader lane)' not in note:
    section = '''
## Round 14264 (downloader lane): the recent-downloads card, driven across a reload

The card under the downloader is the only record of what a person downloaded: one key (`vp-dl-hist`), one cleaner shared by five readers
since 8210, and a Clear that 8245 taught to check the removal actually landed rather than claim it. Nobody had driven it from the page -
that a stored history draws in the order it was written, that a reload keeps it, and that Clear empties the stored key and not only the
card.

Measured on 2026-12-25 with three seeded rows, and it holds: the card draws "Video - One", "Video - Two", "Video - Three" in that order
with Clear and Copy offered; a reload draws the same three in the same order; Clear asks first ("Clear the download history? 3 entries will
be removed."), the card hides, and the stored key is gone; a reload after that still shows nothing.

Guard: `tests/round14264-the-recent-downloads-survive-a-reload.browser.cjs`. Shown able to fail by taking the removal out of the clear
handler while it still reported success: the card stays drawn with all three rows and the guard fails with "a cleared history must hide the
card". Green on main. Tooling round: no app change, no version.

Instrument note: the guard seeds the history once, behind a marker key. An `addInitScript` that seeds on every navigation puts the rows
back after the reload that follows a clear, and then the guard measures its own seed instead of the app.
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
FILES = ['scripts/prep-14264.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md', G]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14264.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
