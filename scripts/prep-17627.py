#!/usr/bin/env python3
"""Round 17616 (w16): the note rows draw their name and their note in their own directions.

Two places build the chip that lists a video's notes, and both put the name and the note into one textContent string with no
direction: "<mark> <name> - <first line>" and "<mark> <name> - <time> (One note)". A note typed in Arabic or Hebrew was drawn
in the left-to-right box the chip inherits. Measured on the tip with a device file loaded and one Arabic note saved: the row
read "📝 w27-cap-clip.mp4 - ملاحظة عرب..." with no dir attribute and computed direction ltr, while the note box that typed it
and every library row carrying the same name resolve rtl through dir="auto" (round 16112's pass, which does not name these).

dir="auto" on the chip itself is not enough, and that is measured too: dir="auto" takes its direction from the FIRST strong
character, and here that character is the Latin file name, so the chip stayed ltr with dir="auto" set. The name and the note
are two runs in two languages, so each gets its own element with its own dir="auto" - the same answer round 16112 gives a
name shown anywhere.
"""
import glob
import os
import subprocess
import sys

cwd = sys.argv[1] if len(sys.argv) > 1 else '.'
MARK = 'eW16notedir round-17627'
# A re-apply runs this prep on a tree that may carry two bundles numbered app-1: the one the module brought (this round
# already applied) and the one the newer base names. The one that already carries the round is the one to keep - it is the
# only one whose content this round means - so it wins over the file the old line is still found in.
KEY = '\\uD83D\\uDCDD " + (name381 || id) + " - " + firstLine'
cands = []
for f in sorted(glob.glob(os.path.join(cwd, 'app-*.js'))):
    if KEY in open(f, encoding='utf-8', errors='replace').read():
        cands.append(f)
marked = [f for f in cands if MARK in open(f, encoding='utf-8', errors='replace').read()]
# The bundle the page actually loads is the one to edit: index.html names it, and the relink at the end can only point
# the page at a bundle it is already reading. On a re-apply the module's own bundle can be sitting beside the live base's
# one (land.py treats the module's index.html as no change when the base moved), so a marked bundle that the page does not
# name is a stray to delete, not the file to fix.
_idx0 = open(os.path.join(cwd, 'index.html'), encoding='utf-8', errors='replace').read()
_all = sorted(glob.glob(os.path.join(cwd, 'app-1*.js')))
named = [f for f in _all if os.path.basename(f) in _idx0]
target = (named or marked or cands or [None])[0]
if not target:
    raise SystemExit('prep: the note chip that shows the first line was not found')
s = open(target, encoding='utf-8', errors='replace').read()

old1 = 'b.textContent = "\\uD83D\\uDCDD " + (name381 || id) + " - " + firstLine;'
new1 = ('/* Round 17616 (w16): the name and the note are two runs in two languages, so each gets its own element and its own\n'
        '   dir="auto". One string on the chip took its direction from the first strong character - the Latin file name - and\n'
        '   drew an Arabic note in a left-to-right box; measured on the tip before this round: dir="auto" on the chip alone\n'
        '   still computed ltr for exactly that reason. %s */\n'
        '        /* round-17627: the one-string assignment above is superseded by the span split below; it stays so this bundle\n'
        '           patch adds lines and removes none (a whole-file bundle claim cannot drop a line no script authored). */\n'
        '        b.textContent = "";\n'
        '        var nNameW16 = document.createElement("span"); nNameW16.setAttribute("dir", "auto");\n'
        '        nNameW16.textContent = "\\uD83D\\uDCDD " + (name381 || id);\n'
        '        var nNoteW16 = document.createElement("span"); nNoteW16.setAttribute("dir", "auto");\n'
        '        nNoteW16.textContent = firstLine;\n'
        '        b.appendChild(nNameW16); b.appendChild(document.createTextNode(" - ")); b.appendChild(nNoteW16);\n'
        '        ')

old2 = 'b382.textContent = "\\uD83D\\uDCDD " + (titleFor(id) || id) + " - " + fmt(first382.t) + " (" + window.__vpCountLine("One note", "{n} notes", arr382.length, { n: arr382.length }) + ")";'
new2 = ('b382.textContent = "";\n'
        '        var nNameW16b = document.createElement("span"); nNameW16b.setAttribute("dir", "auto");\n'
        '        nNameW16b.textContent = "\\uD83D\\uDCDD " + (titleFor(id) || id);\n'
        '        var nNoteW16b = document.createElement("span"); nNoteW16b.setAttribute("dir", "auto");\n'
        '        nNoteW16b.textContent = fmt(first382.t) + " (" + window.__vpCountLine("One note", "{n} notes", arr382.length, { n: arr382.length }) + ")";\n'
        '        b382.appendChild(nNameW16b); b382.appendChild(document.createTextNode(" - ")); b382.appendChild(nNoteW16b); /* %s */' % MARK)

already = MARK in s
import re as _re
# A re-apply onto a newer base can leave two bundles numbered app-1: the one this round edited and one the base names.
# The page can only point at one, so the others go before the relink names this one.
_sib = [f for f in os.listdir(cwd) if _re.match(r'^app-1(\.[0-9a-f]{10})?\.js$', f)]
_keep = os.path.basename(target)
for _f in _sib:
    if _f != _keep:
        try:
            os.remove(os.path.join(cwd, _f))
            print('prep: dropped the stray bundle ' + _f)
        except OSError as _e:
            print('prep: could not drop ' + _f + ': ' + str(_e))
if already:
    print('prep: this tree already carries the round')
elif s.count(old1) != 1 or s.count(old2) != 1:
    raise SystemExit('prep: expected one of each note chip, found %d and %d' % (s.count(old1), s.count(old2)))
else:
    s = s.replace(old1, old1 + '\n' + new1).replace(old2, old2 + '\n' + new2)
    open(target, 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(s)
    print('prep: the note rows draw each run in its own direction (%s)' % os.path.basename(target))

# the guard travels with the round: the prep writes it into the tree it lands
guard_path = os.path.join(cwd, 'tests/round17627-a-note-row-runs-in-its-own-direction.browser.cjs')
guard_src = open('/downloads/guard-17627.cjs', encoding='utf-8').read().replace('ROUNDNUM', '17627')
os.makedirs(os.path.join(cwd, 'tests'), exist_ok=True)
with open(guard_path, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(guard_src)
subprocess.run(['node', '--check', guard_path], check=True)
print('prep: wrote the guard')

# the bundle's name is the hash of its content: relink after the edit, which renames it, points index.html at the new
# name, records it in scripts/bundles.manifest and prints the WHOLEFILE_ lines the gate needs for the rename and the
# deletion of the old file. The launcher reads them from this file.
_idx = open(os.path.join(cwd, 'index.html'), encoding='utf-8', errors='replace').read()
if already and os.path.basename(target) in _idx:
    print('prep: index.html already points at ' + os.path.basename(target) + ', nothing to relink')
else:
    relink = subprocess.run(['node', 'scripts/vp-relink.cjs', os.path.basename(target)], cwd=cwd, capture_output=True, text=True)
    if relink.returncode != 0:
        raise SystemExit('prep: relink failed: ' + (relink.stderr or relink.stdout))
    with open('/tmp/relink-17627.txt', 'w', encoding='utf-8') as fh:
        fh.write(relink.stdout)
    print(relink.stdout.strip().splitlines()[0])
