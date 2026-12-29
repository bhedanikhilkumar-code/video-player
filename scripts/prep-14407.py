#!/usr/bin/env python3
"""Round 14407 (downloader): when the server hands back another format, the card says so.

Tooling round: a guard and a lane note. Re-runnable: land.py runs this inside the landing lock, so every step checks the tree first.

    python3 scripts/prep-14407.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14407'
G = 'tests/round14407-a-file-that-came-as-another-format-says-so.browser.cjs'
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


note = read(NOTE)
if '## Round 14407 (downloader lane)' not in note:
    section = '''
## Round 14407 (downloader lane): when the server hands back another format, the card says so

The formats list is a promise about what a person will get. Two questions stood open: whether a listed format can fail to download, and
whether the list stays true as it ages.

Measured on 2026-12-25 against the live server and in the page:

  - a site that retires a format no longer fails the whole download: the server retries once with the next format it has and marks the
    answer `used: "fallback"` (13235), and the card turns that marker into "That format was not available, so the file came as WEBM." -
    on the card's own download as a toast, and on a queue row as its own span with `data-qkind="fallback"` (13260). Both were driven here
    for the first time and both hold;
  - asking the live server for a format the link does not list (`format: "22"` on a direct mp4) still came back done, because the retry
    covers it - the file is the only one the link has, and the person is told if it came as another format;
  - the list itself lives in the page's memory only: there is no age on it and no refresh, so a list twenty minutes old is the same list.
    The download it starts re-resolves the link on the server, so the age of the list is not what decides the outcome - the site's own
    link is, and a link the site has expired comes back as the ordinary extract failure with its sentence, not as a chip that does nothing.

Guard: `tests/round14407-a-file-that-came-as-another-format-says-so.browser.cjs`, a stubbed API whose download answers `used: "fallback"`
and `name: fixture.webm`: the card says the format was not available and names WEBM, and the queue row carries the same sentence. Shown
able to fail by making the card ignore the marker: the guard fails with "the card says the format was not available".

Nothing here is an app change: the sentence and the marker both already existed, and this is the round that proves they reach a person.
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
FILES = ['scripts/prep-14407.py', INDEX, NOTE, G]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14407.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
