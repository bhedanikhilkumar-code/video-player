#!/usr/bin/env python3
"""Round 16716 (w29): a playlists store that parses but is not a list is damage, like the other stores."""
import glob, os, sys
cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
b = sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))
assert len(b) == 1, b
path = b[0]
s = open(path, encoding='utf-8').read()
anchor = 'if (!bad && k === "vp-chapters.v1" && (!parsed9388 || typeof parsed9388 !== "object" || Array.isArray(parsed9388))) bad = true;'
assert s.count(anchor) == 1, s.count(anchor)
add = ('\n      /* Round 16716 (w29): the library, the settings, the player controls, the chapters, the tags and the\n'
       '         palette stores all got this rule (14370 onwards); the playlists store had the same gap. A value that\n'
       '         parses to anything but a list is damage for vp-playlists.v1 too: measured with {"nope":1} and with a\n'
       '         bare string, the app drew no playlist card and said nothing at all, while a broken array on the same\n'
       '         store was copied and announced. Same path as the others now - bytes copied, key dropped, one sentence. */\n'
       '      if (!bad && k === "vp-playlists.v1" && !Array.isArray(parsed9388)) bad = true;')
s = s.replace(anchor, anchor + add)
open(path, 'w', encoding='utf-8', newline='\n').write(s)
print('patched playlists shape rule into ' + os.path.basename(path))
