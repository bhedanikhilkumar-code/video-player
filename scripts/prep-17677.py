#!/usr/bin/env python3
"""Round 17677 (lane w11): every select that sits in a track keeps its padding inside it."""
import os, re, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
os.chdir(cwd)
OLD = '''/* Round 17664 (w11): a select that sits in a label field keeps its padding inside its track. The rule above holds every
   select at content-box on purpose - a select draws its own padding and keeps its native look - but a field row puts the
   select in a grid or flex track and gives it width:100%, so the padding landed outside the track. Measured at 390px on
   the search builder's three dropdowns: a 294px row holding 340px selects whose right edge sat 46px past the row, at the
   viewport edge, until fit() (round 423) fitted them when the card was opened. A select directly inside a label is a field
   control in a track, never a control that owns its row, so its padding belongs inside its width from the first paint. */
label > select { box-sizing: border-box !important; }
'''
NEW = '''/* Round 17664 (w11): a select that sits in a label field keeps its padding inside its track. The rule above holds every
   select at content-box on purpose - a select draws its own padding and keeps its native look - but a field row puts the
   select in a grid or flex track and gives it width:100%, so the padding landed outside the track. Measured at 390px on
   the search builder's three dropdowns: a 294px row holding 340px selects whose right edge sat 46px past the row, at the
   viewport edge, until fit() (round 423) fitted them when the card was opened. A select directly inside a label is a field
   control in a track, never a control that owns its row, so its padding belongs inside its width from the first paint. */
/* Round 17677 (w11): the same defect one container over, where the select's field is the card itself rather than a label -
   measured at 390px on the base, five selects hung 45 to 46px past their parent's content box: csLine263 and csOp263 in the
   r239 card, mediaExportSource349 and mediaExportFormat349 in the export card, mediaCollectionSource349 in its form. A
   select whose parent is a label, a form or a details card is a field control in that track, never a control that owns its
   own row, so the same border-box rule covers all of them. */
label > select, form > select, details > select { box-sizing: border-box !important; }
'''
text = open('index.html', encoding='utf-8', errors='surrogateescape').read()
if 'Round 17677 (w11)' in text:
    print('round 17677: already applied'); sys.exit(0)
if text.count(OLD) != 1:
    print('round 17677: the 17664 rule is not where this round left it (%d) - re-read it' % text.count(OLD)); sys.exit(5)
open('index.html', 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(text.replace(OLD, NEW))
print('round 17677: applied the track-select rule')
