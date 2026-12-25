#!/usr/bin/env python3
"""Round NUM (w31, tooling): the long session and the list's own actions at 500 are recorded too.

Two measurements the previous record left open, now taken on 7624e2e at 390x844, plus the two kit faults the landing lane
had to repair - written into docs/lane-notes/w31.md so the next kit from this lane does not ship them again.

No app change, no version, no package.json, no rounds/NUMBERS.md.
"""
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
NOTE = 'scripts/w31-seam-note2.md'
LANE = 'docs/lane-notes/w31.md'
INDEX = 'docs/lane-notes.md'
GUARD = 'tests/round%s-the-long-session-record-keeps-its-numbers.test.cjs' % NUM
GUARD_TEMPLATE = 'scripts/w31-seam-record2-guard.tpl.cjs'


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
    marker = '## The long session and the list'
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
    # Only this lane's own row count. The total sentence is the landing's to settle at commit time (fleet rule,
    # 2026-12-25): a prep that rewrites it makes the file disagree with the landing's own count.
    idx = re.sub(pat, lambda m: m.group(1) + str(n) + m.group(2), idx, count=1)
    write(INDEX, idx)
    write(GUARD, read(GUARD_TEMPLATE).replace('%NUM%', NUM))
    print('applied round %s (tooling): %s now has %d sections; the index row says %d and the total sentence is left to the landing' % (NUM, LANE, n, n))


if __name__ == '__main__':
    main()
