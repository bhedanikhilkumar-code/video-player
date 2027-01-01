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
# Round 16982 (w5): the merge subject v551.3's tag pointed at - "Merge pull request: Round 16874 two position undos
# take their write's verdict" - names its round and its title with no colon after the number, because that lane wrote
# its merge title without one. release-notes refused it with "does not name a round", so v551.3 shipped a tag with no
# Release and no npm package. The round is read after the container a merge subject opens with, so a bare subject that
# only passes through a number - "Round 9001 shipped without a title" - is still refused: this reads a merge that names
# its round, not a number that happens to appear.
SUBJECT_ROUND_MERGE = re.compile(r'^Merge pull request: Round (\d+)(?: \(([^)]+)\))?\s+\S')


def read_ledger():
    """Round 15529 (w19), from v173.9: the ledger a release quotes is main's, not the tag's.

    A release checks out the TAG, so rounds/NUMBERS.md in the worktree is the file as that tag was cut. A row corrected
    after the tag was cut - 15468's stray number was one - could never reach a repair release: the body quoted the old
    text from a file the tag cannot change. The ledger is the record of what landed, and main is where it is current, so
    it is read from origin/main and the worktree copy is only the fallback for a tree with no remote (a guard's temp
    repo, or a checkout with no network).
    """
    try:
        subprocess.run(['git', 'fetch', '--quiet', '--depth', '1', 'origin', 'main'],
                       capture_output=True, text=True, timeout=120)
    except (OSError, subprocess.SubprocessError):
        pass
    got = subprocess.run(['git', 'show', 'FETCH_HEAD:rounds/NUMBERS.md'], capture_output=True, text=True)
    if got.returncode == 0 and got.stdout.strip():
        return got.stdout, 'origin/main'
    try:
        with open('rounds/NUMBERS.md', encoding='utf-8') as fh:
            return fh.read(), 'this tree'
    except OSError as e:
        print('release-notes: rounds/NUMBERS.md cannot be read (%s)' % (e.strerror or e), file=sys.stderr)
        return None, None


def main(argv):
    if len(argv) != 1:
        print('usage: release-notes.py TAG', file=sys.stderr)
        return 2
    tag = argv[0]
    subject = subprocess.run(['git', 'log', '-1', '--format=%s', tag], capture_output=True, text=True)
    if subject.returncode != 0:
        print('release-notes: %s is not a tag this tree can read, so the release has nothing to name' % tag, file=sys.stderr)
        return 1
    found = (SUBJECT_ROUND.search(subject.stdout) or SUBJECT_ROUND_TRAILING.search(subject.stdout)
             or SUBJECT_ROUND_MERGE.search(subject.stdout))
    if not found:
        print('release-notes: %s does not name a round ("%s"), so this release cannot say what landed'
              % (tag, subject.stdout.strip()), file=sys.stderr)
        return 1
    number, lane = found.group(1), (found.group(2) or '').strip()
    ledger, ledger_source = read_ledger()
    if ledger is None:
        return 1
    print('release-notes: the ledger came from %s' % ledger_source, file=sys.stderr)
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
