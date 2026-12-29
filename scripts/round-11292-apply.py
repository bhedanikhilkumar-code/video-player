#!/usr/bin/env python3
"""Round 11292 (worker 19): no test names the soak fixture path directly. Test-only; no bundle change."""
import os, sys

NOTE = """

## Round 11292 - the rule that keeps the soak fixture out of the tests' own hands

Round 11274 gave the eleven tests that open the 120-second testsrc video a helper that builds it when the box does not
have it, because a box whose /tmp was reset turned round 9389 into a TimeoutError that read as a store which never
recovers. This is the rule that keeps the gap closed: no test may name the path itself, so no test can go back to
depending on a file /tmp does not keep.

`tests/round11292-no-test-names-the-soak-path.test.cjs` scans tests/ for the literal and fails naming the offenders,
with two controls - the helper still names the path and still builds it with ffmpeg, so a fix that deleted the fixture
altogether cannot pass, and the rule excludes itself and the helper, since both quote the literal on purpose. Bitten by
putting the literal back into round 9384, which fails it naming that file.
"""

def main():
    lane = 'docs/lane-notes/w19.md'
    doc = open(lane, encoding='utf-8').read() if os.path.exists(lane) else '# Lane notes: multi-tab and data integrity (worker 19)\n'
    if '## Round 11292' not in doc:
        open(lane, 'w', encoding='utf-8').write(doc.rstrip('\n') + NOTE)
    print('files tests/round11292-no-test-names-the-soak-path.test.cjs docs/lane-notes/w19.md')
    print('delete')
    return 0

if __name__ == '__main__':
    sys.exit(main())
