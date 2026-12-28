#!/usr/bin/env python3
"""The body of a GitHub Release: the round that landed, and the distribution paragraph.

    python3 scripts/release-notes.py TAG

Round 13996 (w22): every release this repository published carried one identical paragraph - the ZIP and npm tarball
description - so a person reading the Releases page could see that something shipped and never what. The tag already names
the round in the commit it points at, and rounds/NUMBERS.md already carries that round's row, so the release can say both
without anyone writing it twice. A tag whose commit names no round, or a round with no row, stops here: a release that
cannot say what landed is not a release this repository should publish. A subject that ends at the number - "Round
15468", with no title after it - names its round too; the title comes from the ledger row (round 15496).

Old releases are not rewritten. This decides the body of the next one.
"""
import re
import subprocess
import sys

DISTRIBUTION = (
    "Static browser app distribution. The ZIP and npm tarball contain the same allowlisted app files. See the bundled "
    "README for static hosting, BUILD-INFO.json for the exact source commit, and SHA256SUMS.txt for archive checksums.\n"
    "\n"
    "No backend, media files, native installer or credentials are bundled. Online playback needs internet. Player effects "
    "do not alter original media files."
)

SUBJECT_ROUND = re.compile(r'Round (\d+)(?: \(([^)]+)\))?:')
# Round 15496 (w19): a subject can end at the number itself - "Round 15468" - which is what the tag v173.9 pointed at
# when its release refused. The number still names the round and the ledger row still carries the title, so the
# trailing form is read too. It is anchored to the end of the subject, so "Round 9001 shipped" stays refused: a
# release must not name a round the subject only passed through.
SUBJECT_ROUND_TRAILING = re.compile(r'Round (\d+)(?: \(([^)]+)\))?\s*$')


def main(argv):
    if len(argv) != 1:
        print('usage: release-notes.py TAG', file=sys.stderr)
        return 2
    tag = argv[0]
    subject = subprocess.run(['git', 'log', '-1', '--format=%s', tag], capture_output=True, text=True)
    if subject.returncode != 0:
        print('release-notes: %s is not a tag this tree can read, so the release has nothing to name' % tag, file=sys.stderr)
        return 1
    found = SUBJECT_ROUND.search(subject.stdout) or SUBJECT_ROUND_TRAILING.search(subject.stdout)
    if not found:
        print('release-notes: %s does not name a round ("%s"), so this release cannot say what landed'
              % (tag, subject.stdout.strip()), file=sys.stderr)
        return 1
    number, lane = found.group(1), (found.group(2) or '').strip()
    try:
        with open('rounds/NUMBERS.md', encoding='utf-8') as fh:
            ledger = fh.read()
    except OSError as e:
        print('release-notes: rounds/NUMBERS.md cannot be read (%s)' % (e.strerror or e), file=sys.stderr)
        return 1
    row = next((line.strip() for line in ledger.split('\n') if re.match(r'^\|\s*%s\s*\|' % number, line)), None)
    if not row:
        print('release-notes: round %s has no row in rounds/NUMBERS.md, so this release cannot say what landed'
              % number, file=sys.stderr)
        return 1
    if not lane:
        # A subject that names no lane ("Round 13980: ...") still has one in the ledger, and the row is the record of
        # which lane landed it. Take it from there rather than publishing a release that cannot say who did the work.
        cells = [c.strip() for c in row.strip('|').split('|')]
        lane = cells[1] if len(cells) > 1 else ''
    print('Round %s%s' % (number, (' (%s)' % lane) if lane else ''))
    print('')
    print(row)
    print('')
    print(DISTRIBUTION)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
