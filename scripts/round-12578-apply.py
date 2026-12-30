#!/usr/bin/env python3
"""Round 12578 (worker 19): a backup says when recovered copies of unreadable stores are not in it.

When the app finds a store it cannot read, it keeps the raw bytes as vp-corrupt-<store> - the only copy of that data. A backup
does not carry them, and its notIncluded sentence named only the offline shelf files, so a person exporting a backup to move
devices loses the recovered copies and the file reads as complete.

Measured: with a truncated vp-notes.v1 on the device, boot copies it to vp-corrupt-vp-notes.v1, and the exported backup carries
notes: {} with unreadable: 0 and a notIncluded sentence that mentions only the shelf.

The export now adds a sentence to notIncluded when the device holds any recovered copy."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

old = ('    notIncluded: "Offline shelf copies - the video and audio files you saved with Save device files offline - are not in this backup. '
       'They stay on the device that saved them, so save them again on the new device.",')
new = ('    notIncluded: "Offline shelf copies - the video and audio files you saved with Save device files offline - are not in this backup. '
       'They stay on the device that saved them, so save them again on the new device."\n'
       '      + (function () {\n'
       '        // Round 12578 (worker 19): a store the app could not read is kept as vp-corrupt-<store> and is the only copy of\n'
       '        // that data. A backup does not carry it, so the file has to say so - measured with a truncated notes store, whose\n'
       '        // backup read as complete.\n'
       '        var any12578 = false;\n'
       '        try { for (var i12578 = 0; i12578 < localStorage.length; i12578++) { var k12578 = localStorage.key(i12578); if (k12578 && k12578.indexOf("vp-corrupt-") === 0) { any12578 = true; break; } } } catch (e12578) { any12578 = false; }\n'
       '        return any12578 ? " Recovered copies of stores this device could not read - their names begin vp-corrupt- - are not in this backup either. They stay on the device that saved them." : "";\n'
       '      })(),')

if s.count(old) != 1:
    sys.exit('apply: the notIncluded line is not where this round expects it (%d)' % s.count(old))
s = s.replace(old, new)


NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12578 - the backup names the recovered copies it leaves out"
NOTE_TEXT = NOTE_HEAD + """

When the app finds a store it cannot read it keeps the raw bytes as vp-corrupt-<store>, and that copy is the only copy of that
data. A backup does not carry it - and the backup's own notIncluded sentence named only the offline shelf files, so a person
exporting a backup to move devices lost the recovered copies while the file read as complete.

Measured: with a truncated vp-notes.v1 on the device, boot copies it to vp-corrupt-vp-notes.v1 and removes the original, and the
exported backup carries notes: {} with unreadable: 0 and the shelf-only sentence.

The export now appends a sentence to notIncluded when the device holds any recovered copy: "Recovered copies of stores this
device could not read - their names begin vp-corrupt- - are not in this backup either. They stay on the device that saved them."
A device with none says nothing extra.

Proved by driving it: tests/round12578-the-backup-names-the-recovered-copies-it-leaves-out.browser.cjs exports twice, once
with a truncated notes store and once without, and asserts the sentence is there in the first and absent in the second. On the
tree before this round it fails by name with the shelf-only sentence.
"""
_note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in _note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(_note.rstrip('\n') + '\n\n' + NOTE_TEXT)

name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
open(name, 'w', encoding='utf-8').write(s)
if name != src:
    h = open('index.html', encoding='utf-8').read()
    if '<script src="%s"></script>' % src not in h:
        sys.exit('apply: index.html does not point at %s' % src)
    h = h.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    open('index.html', 'w', encoding='utf-8').write(h)
    os.remove(src)
print('applied the recovered-copies note ->', name)
