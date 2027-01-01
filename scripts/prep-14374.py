#!/usr/bin/env python3
"""Round 14374 (downloader): a download stopped half way leaves nothing behind.

Tooling round: a guard and a lane note. Cancelling a download is the person changing their mind; 14017 proved the chip stops the task and
says so, 14189 proved a queue row can be stopped, and neither looked at the state a cancel leaves on the device. Re-runnable: land.py runs
this inside the landing lock, so every step checks the tree first.

    python3 scripts/prep-14374.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14374'
G = 'tests/round14374-a-cancelled-download-leaves-nothing-behind.browser.cjs'
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


note = read(NOTE)
if '## Round 14374 (downloader lane)' not in note:
    section = '''
## Round 14374 (downloader lane): a download stopped half way leaves nothing behind

14017 gave the card a Cancel and 14189 gave a queue row one. What neither drove is the state a cancel leaves: a partial file in the
library, a row on the offline shelf, a history entry, a bar stuck where the download stopped, or a queue row still saying running would
each be a cancel that only half happened.

Measured on 2026-12-25 against a stubbed API whose download sits at forty percent, and on the live Render server:

  - the card says "You cancelled this download.", offers Retry, takes the Cancel chip away, hides the bar and puts its width back to zero;
  - the running record is cleared, the library store is byte-for-byte what it was before the download, there is no `vp-dl-hist` entry and
    no `vp-media-shelf346.v1` row, and no queue row is left saying a stopped download is running;
  - a reload afterwards sends nothing about that task - no resume, no poll - and writes no record back;
  - the server drops the task's work directory on cancel: a second cancel answers `{"cancelled": true}`, the status reads
    `{"code": "cancelled", "message": "You cancelled this download."}`, and `/files/<id>` answers 404, so no half file is served.

All of it holds, so this round adds a guard and no app change.

Guard: `tests/round14374-a-cancelled-download-leaves-nothing-behind.browser.cjs`, a stub of the API and the card driven through a
download, a cancel and a reload. Shown able to fail by taking the record clear out of the card's cancel: the guard fails with "the record a
reload would resume is cleared" - a cancel that stops the bar but leaves the download resumable. Tooling round: no app change, no version.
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
FILES = ['scripts/prep-14374.py', INDEX, NOTE, G]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14374.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
