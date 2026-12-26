#!/usr/bin/env python3
"""Round 14398 (downloader): the download history tells the truth about what finished.

Tooling round: a guard and a lane note. Re-runnable: land.py runs this inside the landing lock, so every step checks the tree first.

    python3 scripts/prep-14398.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14398'
G = 'tests/round14398-the-history-tells-the-truth-about-what-finished.browser.cjs'
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


note = read(NOTE)
if '## Round 14398 (downloader lane)' not in note:
    section = '''
## Round 14398 (downloader lane): the download history tells the truth about what finished

The history card is the record of what a person downloaded. 14264 drove it across a reload; what nobody had driven is the line between the
three outcomes - a download that finished, one that was cancelled and one that failed - and whether the list's cap says anything when it
drops a row.

Measured on 2026-12-25 in the page against a stubbed API, and it all holds:

  - a download that finished writes one row, `{url, title, kind, codec, t}`, and the row is still there with the same title and kind after
    the app restarts;
  - a cancelled download writes no row, and neither does one that failed - the history never claims a file the person does not have. The
    card's three `histAdd` call sites are all completion paths, which is why;
  - the list keeps ten. The eleventh download drops the row at the end of the list and says nothing about it: the list is in the order rows
    were added rather than sorted by the row's own `t`, so the row that goes is the last one stored, not the one with the oldest timestamp.
    That is what a recent-downloads list means, and it is now pinned so the cap cannot quietly change.

Guard: `tests/round14398-the-history-tells-the-truth-about-what-finished.browser.cjs`. Shown able to fail by making a download that ended in
an error write a row: the guard fails with "a cancelled download writes no history row" naming the row a person would read as a file they
own.

Instrument notes, both hit while writing it: a done download clicks a link at the file URL, so a stub that answers with `video/mp4` and no
`content-disposition` navigates the page away and the measurement reads an empty document - the stub answers `attachment` and the page
cancels the download. And the downloader card's ids are not stable across trees, so the guard asks for them by the ids the card builds
today and fails loudly when they are gone rather than measuring nothing.
'''
    write(NOTE, note + section)
    idx = read(INDEX)
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

subprocess.run(['node', 'tests/round373-trcoverage.test.cjs'], cwd=ROOT, check=True)

# rounds/NUMBERS.md is the lander's - it writes the row, and a lane that carries the file rewrites rows other lanes landed after it.
FILES = ['scripts/prep-14398.py', INDEX, NOTE, G]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14398.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
