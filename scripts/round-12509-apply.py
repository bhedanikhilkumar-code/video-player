#!/usr/bin/env python3
"""Round 12509 (worker 19): "Fill titles" does not claim a fill it did not save.

The library check's Fill titles button fills missing titles from another list, saves both stores, ignores both verdicts, and then
prints "Titles filled: N". Measured with both stores refusing writes: the card said "Titles filled: 1" and the store still held
the empty title. The titles are now put back in memory and the card says nothing was saved when either write is refused."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

old = ("T('Fill titles'),function(){var s=scan(),n=0;s.fix.forEach(function(x){if(!x.title&&s.map[x.id]){x.title=s.map[x.id];n++;}});"
       "saveLib();savePlaylists();renderLib();renderPlaylists();$('lcMsg').textContent=T('Titles filled:')+' '+n;paint();}")
new = ("T('Fill titles'),function(){var s=scan(),n=0,undone12509=[];s.fix.forEach(function(x){if(!x.title&&s.map[x.id]){undone12509.push({row:x,old:x.title});x.title=s.map[x.id];n++;}});"
       "/* Round 12509 (worker 19): two stores written, two verdicts, and a sentence that has to match them - a refused write used to\n"
       "   leave the card saying \"Titles filled: N\" over titles that were never saved. */\n"
       "var okLib12509=saveLib(),okPl12509=savePlaylists();\n"
       "if(okLib12509===false||okPl12509===false){undone12509.forEach(function(u){u.row.title=u.old;});renderLib();renderPlaylists();"
       "$('lcMsg').textContent=T('Could not save the titles - nothing was changed.');paint();return;}\n"
       "renderLib();renderPlaylists();$('lcMsg').textContent=T('Titles filled:')+' '+n;paint();}")

if s.count(old) != 1:
    sys.exit('apply: the fill-titles handler is not where this round expects it (%d)' % s.count(old))
s = s.replace(old, new)

anchor = '    "Titles filled:":'
if s.count(anchor) != 1:
    sys.exit('apply: the message table is not where this round expects it')
s = s.replace(anchor,
              '    "Could not save the titles - nothing was changed.": ["शीर्षक सेव नहीं हो सके - कुछ भी नहीं बदला.", "શીર્ષક સેવ થઈ શક્યાં નહીં - કંઈ પણ બદલાયું નથી."],\n' + anchor)


NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12509 - fill titles does not claim a fill it did not save"
NOTE_TEXT = NOTE_HEAD + """

The library check card's Fill titles button fills missing titles from another list, saves the library and the playlists, ignores
both verdicts, and prints "Titles filled: N". Measured with both stores refusing writes (QuotaExceededError on vp-library.v1 and
vp-playlists.v1): the card said "Titles filled: 1" and the store still held the empty title.

The button now keeps the rows it touched and their old titles, checks both verdicts, and on either refusal puts the titles back,
re-renders, and says "Could not save the titles - nothing was changed."

This is the first of the five two-store writers that check neither verdict, and the one that lies in words rather than by
omission: the other four at least say nothing when they fail. Proved by driving it:
tests/round12509-fill-titles-does-not-claim-a-fill-it-did-not-save.browser.cjs opens the Library check card, stubs both
stores to refuse, presses Fill titles, and asserts the store keeps the titles it had and the card does not claim a fill. On the
tree before this round it fails by name, with "Titles filled: 1" over an unsaved title.

Also recorded for the next lane: the count of five two-store writers was accurate - all three of the remaining ones (the
unavailable-video and extra-copies removals, and the title-tidy apply and undo) are data paths, not paints, so the count can be
trusted without redoing the pass.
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
print('applied the fill-titles round ->', name)
