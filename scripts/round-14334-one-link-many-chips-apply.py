#!/usr/bin/env python3
"""Round 14334 (w29): the fleet's guard discipline records the lesson three rounds tonight paid for.

Documentation only - nothing a person using the player can see changes, so the round is tooling and declares no version.
"""
import re

DOC = 'docs/guard-discipline.md'
NOTE = 'docs/lane-notes/w29.md'
INDEX = 'docs/lane-notes.md'
HEADING = '## A claim the app makes about a link is made in more than one place'
ROW = '| [w29.md](lane-notes/w29.md) | %d | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |\n'

DOC_SECTION = HEADING + '''

Three rounds on 2026-12-25 closed the same seam one chip at a time. The share card (14185) said the link opened this video at
0:03 and looped 0:03 to 0:05; the WhatsApp chip (14273) built the same sentence from the clock instead; the QR caption
(14314) captioned a code carrying `from=3&to=5` with "QR code for this video at 0:03." Each was written where its own
sentence was easy, and each was true of the clock and false of the link it handed over.

The rule that would have caught all three at once: when a round fixes a sentence that describes a link, a copy or a sheet,
find every other path that builds the same claim before writing the fix - grep the link builder (`shareLink(`) and the
clipboard call, not the chip's label - and measure each path on the same link. One link described by four chips is one
claim made in four places; a round that fixes one leaves three wrong, and the next rounds cost what the first would have.

The same rule holds for what a guard is allowed to believe about the player. Round 14223 found every "opens at 0:05" claim
unmeasurable because the YouTube stub read no address: the app had been putting the moment in the embed (`&start=`), and the
stub answered 0 however the page asked. A guard built on the stub's answer would have reported a defect in the app that did
not exist. Before trusting a harness answer, check the harness was asked the question - the stub reads `start=` now, and
says so in its own header.
'''

NOTE_SECTION = '''
## Round 14334 (w29): the lesson three chips paid for is written into the discipline

Tooling round: `docs/guard-discipline.md` gains a section on a claim made in more than one place, from the three rounds
that closed this seam one chip at a time tonight - the share card (14185), the WhatsApp message (14273) and the QR caption
(14314, parked until app rounds are open again). No sentence a person reads changes, no version is declared, and the
index row above is derived from this note's own headings.
'''


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


def write(p, s):
    with open(p, 'w', encoding='utf-8') as f:
        f.write(s)


if __name__ == '__main__':
    doc = read(DOC)
    if HEADING not in doc:
        if not doc.endswith('\n'):
            doc += '\n'
        write(DOC, doc + DOC_SECTION)
    else:
        print('round 14334: %s already carries the section' % DOC)
    note = read(NOTE) if __import__('os').path.exists(NOTE) else ''
    nh = [l for l in NOTE_SECTION.splitlines() if l.startswith('## ')][0]
    if nh not in note:
        write(NOTE, note + NOTE_SECTION)
    sections = len(re.findall(r'(?m)^## ', read(NOTE)))
    if not sections:
        raise SystemExit('round 14334: %s is missing or carries no section' % NOTE)
    row = ROW % sections
    index = read(INDEX)
    have = re.search(r'^\| \[w29\.md\]\(lane-notes/[^)]+\) \| (\d+) \|', index, re.M)
    if have is None:
        lines = index.splitlines(True)
        last = max(i for i, l in enumerate(lines) if l.startswith('| ['))
        lines.insert(last + 1, row)
        write(INDEX, ''.join(lines))
    elif int(have.group(1)) != sections:
        write(INDEX, index[:have.start(1)] + str(sections) + index[have.end(1):])
    print('round 14334: docs/guard-discipline.md carries the section; the note carries %d section(s) and the row states %d' % (sections, sections))
