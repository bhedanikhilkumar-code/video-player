#!/usr/bin/env python3
# 14899 (w11): the text and .m3u exports name the filter that hid the rows.
#
# A guard-only round: it changes no app code. The five export paths it guards were fixed in rounds 7364, 7367, 7372 and
# 5643 and none of them had a test, so this apply writes the lane note and nothing else. The guard file itself is authored
# in the worktree and the prep restores it from /tmp if a reset took it away.
import io, sys

MARK = 'Round 14899'
NOTE = (
    "\nRound 14899 (w11): the text and .m3u exports name the filter that hid the rows.\n\n"
    "Five export paths answer a search that emptied their card - Favourites' and Watch later's \"Save as text file\", and\n"
    "the three \"Save as .m3u\" chips - and none of them had a guard. The copy buttons got one in round 14712; these five,\n"
    "fixed in rounds 7364, 7367, 7372 and 5643, were unguarded, so an edit that put \"No favourites yet\" back over a full\n"
    "store would have gone red nowhere.\n"
    "History's own text-file export is left out of this guard on purpose: on this base it builds from histView() without\n"
    "the search, so a search that hides every row saves the hidden rows and toasts \"History saved as a text file\" - two\n"
    "rows hidden on the card, a 141-byte file listing them. That is a defect of its own and needs the bundle, so it waits\n"
    "for a version round.\n"
    "Green today: the guard seeds one favourite, one Watch later row and two history rows, searches for a word that matches\n"
    "nothing, and requires each of the five paths to name the filter and to write no file. Nothing in this round declares\n"
    "package.json, so it carries the base version and publishes nothing.\n")


def main():
    ln = 'docs/lane-notes/w11.md'
    try:
        cur = io.open(ln, encoding='utf8').read()
    except IOError:
        cur = ''
    if MARK not in cur:
        io.open(ln, 'a', encoding='utf8', newline='\n').write(NOTE)
        print('apply: lane note written')
    print('apply: guard-only round, no app code touched')
    return 0


if __name__ == '__main__':
    sys.exit(main())
