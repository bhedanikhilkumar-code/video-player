#!/usr/bin/env python3
"""Round NUM (w31, tooling): the big-data seam is recorded with the numbers it was measured at.

Four questions - a 500-item playlist, a large import, a full store, a long session - were measured on screen at 390x844
on base d76a20a2. Three answers were honest and the fourth is round 14137, already on main. Nothing in this round changes
the app: it writes the record into docs/lane-notes/w31.md and adds a guard that keeps every number in that record equal to
the code it came from, so the note cannot go stale in silence.

No package.json and no rounds/NUMBERS.md: the landing writes the ledger row, and a tooling round declares no version.
"""
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
NOTE = 'scripts/w31-seam-note.md'
LANE = 'docs/lane-notes/w31.md'
INDEX = 'docs/lane-notes.md'
GUARD = 'tests/round%s-the-big-data-note-keeps-its-numbers.test.cjs' % NUM
GUARD_TEMPLATE = 'scripts/w31-seam-record-guard.tpl.cjs'


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def main():
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    marker = '## The big-data seam, measured'
    lane = read(LANE)
    if marker in lane:
        raise SystemExit('round %s: the record is already in %s' % (NUM, LANE))
    section = read(NOTE)
    if marker not in section:
        raise SystemExit('round %s: %s does not carry the record' % (NUM, NOTE))
    write(LANE, lane + ('' if lane.endswith('\n') else '\n') + section)

    idx = read(INDEX)
    n = len(re.findall(r'^## ', read(LANE), re.M))
    pat = r'(\| \[w31\.md\]\(lane-notes/w31\.md\) \| )\d+( \|)'
    if not re.search(pat, idx):
        raise SystemExit('round %s: no index row for w31.md' % NUM)
    idx = re.sub(pat, lambda m: m.group(1) + str(n) + m.group(2), idx, count=1)
    total = sum(int(x) for x in re.findall(r'^\| \[[^\]]+\]\(lane-notes/[^)]+\) \| (\d+) \|', idx, re.M))
    idx = re.sub(r'The rows above sum to \d+ sections', 'The rows above sum to %d sections' % total, idx, count=1)
    write(INDEX, idx)

    write(GUARD, read(GUARD_TEMPLATE).replace('%NUM%', NUM))
    print('applied round %s (tooling): %s now has %d sections, index says %d' % (NUM, LANE, n, total))


if __name__ == '__main__':
    main()
