#!/usr/bin/env python3
"""Round 14498 (downloader): the lane note tells w13 which rounds landed with no version.

Docs only - no app code, so the landing publishes nothing.
"""
import os
import re
import subprocess
import sys

ROOT = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.')
W13 = 'docs/lane-notes/w13.md'
INDEX = 'docs/lane-notes.md'


def read(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as fh:
        return fh.read()


def write(p, t):
    with open(os.path.join(ROOT, p), 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(t)


base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()
w13 = read(W13)
if '## Rounds that landed with no version' not in w13:
    write(W13, w13 + '''
## Rounds that landed with no version - for the release trail, from the downloader lane

Three rounds in this lane landed without a tag, a Release or a package update, and the ledger has no other place that says so:

- Round 14419 (the card says when the server is converting) - merge 2e962eb9. The lander wrote its version into package.json but then
  reported "this landing does not declare package.json, so the merge carries its base version", and it published nothing.
- Round 14456 (another lane's round, named by the desk) - on the same catch-up list; the downloader lane did not land it.
- Round 14493 (a cancelled download cannot paint over its cancel) - merge 6e208e8b. The lander printed no version line at all, so no tag
  was cut and nothing was spent; the merge carries 95.4.0, the version Round 14490 published.

Every other round this lane landed today published its own version (14465 v94.2.0, 14472 v94.5.0, 14487 v95.0.0, 14490 v95.4.0), so the
gap is these three and not a lane-wide pattern.
''')
    idx = read(INDEX)
    m = re.search(r'\| \[w13\.md\]\(lane-notes/w13\.md\) \| (\d+) \|', idx)
    write(INDEX, idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):])
    print('prep: the note for w13 is added and its index row now says %d' % (int(m.group(1)) + 1))
else:
    print('prep: the note for w13 is already there')

FILES = ['scripts/prep-14498.py', INDEX, W13]
module = 'scripts/patch-14498.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ')
print('patch ' + module)
