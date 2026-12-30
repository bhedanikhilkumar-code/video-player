#!/usr/bin/env python3
"""Round 14130 (downloader): every code the server can send is driven through the card, on both paths, in Hindi too.

Re-runnable on purpose: land.py runs this inside the landing lock when main has moved under the round, so every step checks the
tree first and does nothing when its change is already there.

    python3 scripts/prep-14130.py [ROOT]

Prints, last: the base sha, the exact paths the commit carries, and the module path.
"""
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
N = '14130'
G = 'tests/round14118-every-code-reaches-the-card.test.cjs'
SRC = '/tmp/guard-14118.cjs'


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as fh:
        return fh.read()


def write(path, text):
    with open(os.path.join(ROOT, path), 'w', encoding='utf-8') as fh:
        fh.write(text)


# 1. the guard itself
if not os.path.exists(os.path.join(ROOT, G)):
    if not os.path.exists(SRC):
        raise SystemExit('prep: the guard source is not at %s and %s is not in the tree' % (SRC, G))
    shutil.copyfile(SRC, os.path.join(ROOT, G))
    print('prep: %s written' % G)
else:
    print('prep: %s already in the tree' % G)

# 2. the lane note, the index row
note = read('docs/lane-notes/downloader.md')
if '## Round 14130 (downloader lane)' not in note:
    section = '''
## Round 14130 (downloader lane): every server code is driven through the card, on both paths, in Hindi

Round 14110 gave the nine nameless server codes a sentence and every sentence a Hindi and a Gujarati row. That was measured by reading
two tables: the codes out of `server/app.py`, the sentences out of the `ERR` table in the page. Reading a table is not the same claim as
the card showing it - `ERR` is read in two separate places, the single download's `showErr` and the queue row's `it.err`, and a code can
reach the screen through one and not the other. This lane already paid for that lesson once: 14066 put six sentences in the finder, four
of them had no row, and the guard that read the table stayed green.

So this guard drives the card itself, for all 29 codes the server can name, three times over:

  - the single download: the request answers 400 with that code, and `#dlError` must show the code's own sentence, not
    "Something went wrong. Please try again." and not another code's sentence;
  - a queue row: the task answers `status: error` with that code, the row must show the same sentence through `T()`;
  - and the whole set again with `lang: hi`, where each code must answer in Devanagari and must equal the Hindi row in the dictionary.

The server is a free box that sleeps, so every answer is a stub; the codes are read from `server/app.py`, which is what that server
runs, so a code added tomorrow is driven the day it is added.

Shown able to fail, three ways, each on the path it names: replacing the single card's `ERR[code]` lookup with the generic sentence
turns the single assertion red for every code; replacing the queue handler's `ERR[c]` with the generic sentence turns the queue
assertion red; and replacing one Hindi row with its English text turns the Hindi assertion red, naming `convert_failed`.

Green on main: "all 29 server codes reach their own sentence on the card - single download, queue row and in Hindi". 97.4 s alone,
which is why the guard declares 300 s. Tooling round: a guard and a note, no app code, no version.
'''
    write('docs/lane-notes/downloader.md', note + section)
    idx = read('docs/lane-notes.md')
    m = re.search(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|', idx)
    idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    write('docs/lane-notes.md', idx)
    print('prep: the lane note is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the lane note is already there')

# 3. the plan - a tooling round
FILES = ['rounds/NUMBERS.md', 'scripts/prep-14130.py', 'docs/lane-notes.md', 'docs/lane-notes/downloader.md', G]
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
module = 'scripts/patch-14130.py'
subprocess.run(['python3', 'scripts/mkpatch.py', '--declarations-only', 'rounds/NUMBERS.md', module, base] + FILES + ['rounds/NUMBERS.md'],
               cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
