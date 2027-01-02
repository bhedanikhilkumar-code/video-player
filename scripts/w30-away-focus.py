#!/usr/bin/env python3
"""Round w30, twelfth round: the away card hands focus back, instead of leaving it on a removed button.

Run from the tree root. It edits app-1 in place; the prep then relinks the bundle.

The away card appears unbidden after a sleep timer or an alarm fired while the tab was hidden. It takes focus onto its one
button, which is right. Its close path then removes the card and stops there: focus was on that button, the button is gone,
so the browser drops focus to the page body. Measured in the code and in the guard: Escape (or the button) leaves
document.activeElement as the body, and the next Tab starts again at the top of the page. The card already remembers the
element that had focus when it opened (it uses it to stay quiet while someone is typing); it hands focus back there now, and
to the link box when there was nothing real to go back to.
"""
import glob
import sys

files = [f for f in glob.glob('app-1.*.js')]
if len(files) != 1:
    sys.exit('w30-away-focus: expected one app-1 bundle, found %r' % files)
path = files[0]
s = open(path, encoding='utf-8').read()

CLOSE_OLD = 'function awayClose() { try { document.removeEventListener("keydown", awayKey, true); } catch (eAw413072) {} card.remove(); }'
CLOSE_NEW = ('function awayClose() { try { document.removeEventListener("keydown", awayKey, true); } catch (eAw413072) {} card.remove();\n'
    '      /* Round w30 (away card focus): the card took focus onto its button when it opened, and closing it removed that button\n'
    '         and stopped - so focus was left on nothing and the browser dropped it to the page body. It hands focus back to the\n'
    '         element that had it when the card opened (the one it already remembers to stay quiet while typing), and to the link\n'
    '         box when there was nothing real to go back to. */\n'
    '      var backW30 = (awayBack && awayBack.focus && awayBack !== document.body && awayBack !== document.documentElement)\n'
    '        ? awayBack : document.getElementById("linkInput");\n'
    '      if (backW30 && backW30.focus) { try { backW30.focus(); } catch (eW30) {} }\n'
    '    }')

OPEN_OLD = '    var typing = !!(ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable));'
OPEN_NEW = ('    var typing = !!(ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.isContentEditable));\n'
    '    var awayBack = ae;')

if 'awayBack' in s:
    print('w30-away-focus: already applied to %s' % path)
    raise SystemExit(0)
for old in (CLOSE_OLD, OPEN_OLD):
    if s.count(old) != 1:
        sys.exit('w30-away-focus: an anchor matched %d times - the bundle moved: %s' % (s.count(old), old[:60]))
s = s.replace(CLOSE_OLD, CLOSE_NEW, 1).replace(OPEN_OLD, OPEN_NEW, 1)
open(path, 'w', encoding='utf-8').write(s)
print('w30-away-focus: edited %s' % path)
