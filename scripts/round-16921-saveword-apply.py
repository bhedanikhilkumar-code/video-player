#!/usr/bin/env python3
# 16921 (w11): the synced-save guard asks for the sentence the chip gives.
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16921'
path = 'tests/round8152-sync-save-says-what-it-left-out.browser.cjs'
PAIRS = [
 ("  assert.match(m, /Subtitles saved/, 'the chip still confirms the save: ' + JSON.stringify(m));",
  "  // Round " + NUM + " (w11): the chip says \"Subtitles download requested. Your browser chooses where it is saved.\" now -\n"
  "  // a later round stopped promising a save the browser decides - so the old /Subtitles saved/ pin could never pass again and\n"
  "  // the guard has been red on every tree. What it exists for is unchanged: the chip confirms the download and names the cue\n"
  "  // it left out.\n"
  "  assert.match(m, /Subtitles download requested/, 'the chip still confirms the download: ' + JSON.stringify(m));"),
 ("  assert.match(m, /Subtitles saved/, 'the later save confirms itself: ' + JSON.stringify(m));",
  "  assert.match(m, /Subtitles download requested/, 'the later save confirms itself: ' + JSON.stringify(m));"),
]
b = io.open(path, encoding='utf8').read()
if ('Round ' + NUM) in b:
    print('apply: the guard already asks for the new sentence')
else:
    for old, new in PAIRS:
        if b.count(old) != 1:
            print('apply: REFUSED - an anchor is in %d places' % b.count(old)); sys.exit(3)
        b = b.replace(old, new)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: the guard asks for the download sentence in both places')
sys.exit(0)
