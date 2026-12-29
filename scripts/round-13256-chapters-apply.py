#!/usr/bin/env python3
"""Round 13256 (w9): the app calls chapters one thing in Hindi, everywhere.

Hindi has two words for a chapter and the app used both: 21 rendered rows said चैप्टर while the moments card, the shortcut
sheet and the seek tooltip already said अध्याय. YouTube's own Hindi interface says अध्याय, so that is the word the people
watching this app have already seen where they learned what a chapter is.

English and Gujarati are untouched; this is one word, in Hindi, in the rows a person reads.
"""
import glob
import sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

WRONG = 'चैप्टर'
RIGHT = 'अध्याय'
n = s.count(WRONG)
if n == 0:
    sys.exit('apply: %s is not in the bundle - the round has nothing to do' % WRONG)
s = s.replace(WRONG, RIGHT)
open(src, 'w', encoding='utf-8').write(s)
print('apply: %d Hindi row(s) now say %s' % (n, RIGHT))

NOTE_PATH = 'docs/lane-notes/moments-notes-lyrics.md'
NOTE_HEAD = '## Round 13256 (w9): the Hindi word for chapters is one word, and it is the one YouTube uses'
NOTE_TEXT = NOTE_HEAD + """

Hindi has two words for a chapter and the app used both. The chapters panel alone said अध्याय in five places and चैप्टर in
the next control down, and 21 rows in all said चैप्टर while the moments card, the shortcut sheet and the seek tooltip said
अध्याय. A person who learns the feature on one screen meets a second name for it on the next.

The word is **अध्याय**, and the reason is not the count of our own rows. YouTube's Hindi interface calls chapters अध्याय, so
that is the word the people watching this app have already seen on the screen where they learned what a chapter is. Matching
the platform beats matching the majority of our rows; if someone later wants चैप्टर, this is the weighing to argue with.

Gujarati keeps ચેપ્ટર, and not out of inertia: YouTube's own Gujarati Help calls chapters ચૅપ્ટર
(support.google.com/youtube/answer/12825599?hl=gu, read 2026-12-22 - "ચૅપ્ટર અનુસાર વીડિયો જોવા"), so the same
platform-matching argument that decided Hindi decides Gujarati the other way. The one difference worth knowing is spelling,
not naming: our row says ચેપ્ટર and the platform writes ચૅપ્ટર with the ૅ sign. That is a spelling question for whoever owns the
Gujarati rows, not a second name for the feature, and this round does not touch it.

The guard is what a person meets: it opens the chapters panel in Hindi and reads it off the page - the panel names chapters
अध्याय, does not name them a second way, and no rendered sentence on the page still says चैप्टर. It reads the panel's text, not
the bundle's source, so a comment or a variable name cannot make it fail. Red on the base with the panel quoted (it shows
अध्याय and चैप्टर in the same paragraph), green after.
"""
try:
    note = open(NOTE_PATH, encoding='utf-8').read()
except Exception:
    note = ''
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'a', encoding='utf-8').write(('' if not note else '\n') + NOTE_TEXT)

sections = sum(1 for line in open(NOTE_PATH, encoding='utf-8') if line.startswith('## '))
idx = 'docs/lane-notes.md'
lines = open(idx, encoding='utf-8').read().split('\n')
for i, line in enumerate(lines):
    if 'lane-notes/moments-notes-lyrics.md' in line:
        parts = line.split('|')
        old_count = parts[2].strip()
        if old_count != str(sections):
            parts[2] = ' %d ' % sections
            lines[i] = '|'.join(parts)
            print('apply: index row %s -> %d' % (old_count, sections))
        break
else:
    sys.exit('apply: the index row for this lane note is not in docs/lane-notes.md')
open(idx, 'w', encoding='utf-8').write('\n'.join(lines))

num = 'rounds/NUMBERS.md'
line = '| 13256 | w9 | 2026-12-22 | Round 13256 (w9): the Hindi word for chapters is one word, and it is the one YouTube uses |\n'
cur = open(num, encoding='utf-8').read()
if line not in cur:
    open(num, 'a', encoding='utf-8').write(line)
print('apply: patched %s' % src)
