#!/usr/bin/env python3
"""Round 17680 (w16): the refusal guard reads the boxes the app answers in, not every "cannot" on the page.

tests/round10012-a-refusal-built-in-script-still-reaches-the-reader.browser.cjs was red on main, and its red line was not a
refusal at all: the skip-parts panel writes "Skip parts are for YouTube videos - this file cannot have any." into #spList as
an <li class="hint"> when it renders, that line matched the /cannot/ arm of the guard's pattern, and the guard called it an
answer to the import it drives. The answer it does drive for - #libBackupMsg, role="status", "Nothing new to import - this
backup carries no rows." - was never asserted to have been caught.

A document-wide /cannot/ sweep cannot work on this page: the help text under the app's controls says "Find triples that
cannot all remain unmatched even though every pair can." and a dozen more like it. So the guard reads the two boxes the app
answers this action in (#libBackupMsg role="status", #libError role="alert"), empties its list immediately before the drop so
only writes that answer this action count, and requires the import answer itself to be among the lines it caught.

Measured on the tip: both boxes are empty before the drop; after it #libBackupMsg carries the sentence and #libError stays
hidden. Also measured: a module-level regex is not visible inside p.evaluate (another realm) - reading one there throws
ReferenceError inside the observer and every answer reads as missing.
"""
import os
import subprocess
import sys

cwd = sys.argv[1] if len(sys.argv) > 1 else '.'
GUARD = 'tests/round10012-a-refusal-built-in-script-still-reaches-the-reader.browser.cjs'
src = open('/downloads/guard-10012fix.cjs', encoding='utf-8').read()
p = os.path.join(cwd, GUARD)
os.makedirs(os.path.dirname(p), exist_ok=True)
with open(p, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(src)
subprocess.run(['node', '--check', p], check=True)
print('prep: the refusal guard reads the app answer boxes (%s)' % GUARD)
