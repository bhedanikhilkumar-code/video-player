#!/usr/bin/env python3
"""Round 14413 (downloader): two downloads at once - the card refuses a second, and a cancel stops only its own.

Tooling round: a guard and a lane note. Re-runnable: land.py runs this inside the landing lock.

    python3 scripts/prep-14413.py [ROOT]
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14413'
G = 'tests/round14413-two-downloads-at-once.browser.cjs'
NOTE = 'docs/lane-notes/downloader.md'
INDEX = 'docs/lane-notes.md'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


note = read(NOTE)
if '## Round 14413 (downloader lane)' not in note:
    section = '''
## Round 14413 (downloader lane): two downloads at once

The card keeps one running record (`vp-dl-task.v1`) and one Cancel chip, so "two downloads at once" is really a question about the second:
what the card does with it, and whose task its Cancel stops.

Measured on 2026-12-26 in the page against a stubbed API, and on the live server with two real tasks:

  - while a download runs the card's Download button is disabled, so a second download cannot start behind the record's back: a click at
    that moment sends nothing. The card shows the one download it is running;
  - the Cancel chip deletes the task the card is showing and only that one - `DELETE /tasks/d1` for d1, nothing else;
  - the queue is the other door: two queued items are two rows, and the second starts on its own when the first finishes, which is the
    card's own `qNext` step and not a second click;
  - on the server, two concurrent tasks both run. Cancelling one leaves the other running: it answered `{"cancelled": true}` for the
    first while the second went on, and a task started afterwards completed normally too. Cancel is per task.

One thing seen while measuring and left alone: a conversion task (webm) sat at `running 90` for minutes on the free instance while a plain
mp4 started afterwards finished in seconds - the progress number stops at 90 through the convert step. That is the progress scale, not the
two-at-once question, and it is written here so the next lane measuring progress knows what a stuck-looking 90 can be.

Guard: `tests/round14413-two-downloads-at-once.browser.cjs`. Shown able to fail by pointing the Cancel at a fixed id: the guard fails with
"the cancel goes to the card own task: [DELETE /tasks/d0, GET /tasks/d1]".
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
FILES = ['scripts/prep-14413.py', INDEX, NOTE, G]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14413.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
