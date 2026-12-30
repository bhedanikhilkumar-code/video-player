#!/usr/bin/env python3
"""Round 12531 (worker 19): the bin's storage listener keeps the bytes when another tab leaves it unreadable.

The bin listener reads the store when another tab writes it. A value that does not parse empties this tab's bin and leaves the
bytes alone - but the next binSave writes this tab's empty list over them, and binSave has no damage copy, so the unreadable
bytes are gone with nothing kept. The library, the playlists, the channels, the marks and the position store all copy the raw
bytes to vp-corrupt-<store> before replacing them; the bin did not.

The listener now copies the bytes first, the way the channels listener does, and says so once."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

old = ("    } catch (e2) { binItems = []; }\n"
       "    binBaseline407 = JSON.stringify(binItems);")
new = ("    } catch (e2) {\n"
       "      // Round 12531 (worker 19): the store another tab left unreadable is kept before this tab's empty list can replace\n"
       "      // it - the same copy the library, the playlists, the channels and the marks take, and the one the bin was missing.\n"
       "      var binRaw12531 = null; try { binRaw12531 = localStorage.getItem(BIN_KEY); } catch (eBinRaw) { binRaw12531 = null; }\n"
       "      var binCopied12531 = false;\n"
       "      if (binRaw12531 && binRaw12531.length <= 102400) { try { localStorage.setItem('vp-corrupt-' + BIN_KEY, binRaw12531); binCopied12531 = true; } catch (eBinCopy) {} }\n"
       "      try { if (typeof window.__vpCorruptNotice9389 === 'function') window.__vpCorruptNotice9389(BIN_KEY, binCopied12531); } catch (eBinNote) {}\n"
       "      binItems = [];\n"
       "    }\n"
       "    binBaseline407 = JSON.stringify(binItems);")

if s.count(old) != 1:
    sys.exit('apply: the bin listener is not where this round expects it (%d)' % s.count(old))
s = s.replace(old, new)


NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12531 - the bin keeps the bytes another tab broke"
NOTE_TEXT = NOTE_HEAD + """

The bin's storage listener reads the store when another tab writes it. A value that does not parse emptied this tab's bin and left
the bytes alone - but the next binSave writes this tab's empty list over them, and binSave has no damage copy, so the unreadable
bytes were gone with nothing kept. The library, the playlists, the channels, the marks and the position store all copy the raw
bytes to vp-corrupt-<store> before replacing them; the bin was the one that did not.

The listener now copies them first, exactly as the channels listener does, and says so once through the same notice.

This is the one place where the writer-side finding could have been undone: the writers keep damaged bytes, but a listener that
repairs by writing over a store never calls a writer. Two of the four listeners that write do it directly; the other one writes
only the pruned list it just read, which is a decision about its own rows rather than a repair, and the two that call savers are
safe by construction.

Proved by driving it: tests/round12531-the-bin-keeps-bytes-another-tab-broke.browser.cjs opens a second tab, leaves a
truncated vp-bin.v1 behind, and asserts the bytes are still in place and a copy exists at vp-corrupt-vp-bin.v1. On the tree before
this round it fails by name with the copy absent.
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
print('applied the bin-damage round ->', name)
