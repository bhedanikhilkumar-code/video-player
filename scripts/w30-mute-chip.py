#!/usr/bin/env python3
"""Round w30, ninth round: the mute chip follows the keyboard, on a local file too.

Run from the tree root. It edits app-1 in place; the prep then relinks it (scripts/vp-relink.cjs).

Measured on main: a local file playing, the mute chip (#muteBtn) reading "Mute" and aria-pressed="false", sound on. Pressing
"m" muted the file - and the chip still read "Mute" / aria-pressed="false", so a screen reader announced a button that is
not pressed while the sound was off, and the next press (promised as "Mute") would turn it back on. The chip's own click
handler was already fixed for a local file (it asks #lpVideo and paints its own label); the keyboard path was not. The
volume keys have the same hole from the other side: ArrowUp/ArrowDown/+/- set muted=false directly, so a chip left saying
"Unmute" stayed saying it after the sound came back.

One helper paints the chip from the element, and the five key branches that change muted call it.
"""
import glob
import sys

files = [f for f in glob.glob('app-1.*.js')]
if len(files) != 1:
    sys.exit('w30-mute-chip: expected one app-1 bundle, found %r' % files)
path = files[0]
s = open(path, encoding='utf-8').read()

HELPER_OLD = 'function volStep297() { return prefs.volStep297 || 5; }'
HELPER_NEW = (HELPER_OLD + '\n'
    '  /* Round w30 (mute chip): the local player\'s keyboard shortcuts changed the file\'s muted flag behind the mute chip -\n'
    '     pressing "m" muted the sound while the chip still read "Mute" and aria-pressed="false", and the volume keys unmuted\n'
    '     it while a chip that said "Unmute" stayed saying it. The chip is painted from the element here, the same way its own\n'
    '     click handler paints it for a local file. */\n'
    '  function vpMuteChipW30(v) {\n'
    '    try {\n'
    '      var b = $("muteBtn"); if (!b || !v) return;\n'
    '      b.textContent = v.muted ? T("\\ud83d\\udd07 Unmute") : T("\\ud83d\\udd0a Mute");\n'
    '      b.setAttribute("aria-pressed", String(!!v.muted));\n'
    '      if (window.__ccMuteOn) window.__ccMuteOn(!!v.muted);\n'
    '    } catch (e) {}\n'
    '  }')

M_OLD = 'else if (k === "m" || k === "M") lpv319.muted = !lpv319.muted;'
M_NEW = 'else if (k === "m" || k === "M") { lpv319.muted = !lpv319.muted; vpMuteChipW30(lpv319); }'

UP_OLD = 'else if (k === "ArrowUp") { lpv319.muted = false; lpv319.volume = Math.min(1, Math.round((lpv319.volume + volStep297() / 100) * 100) / 100); }'
UP_NEW = 'else if (k === "ArrowUp") { lpv319.muted = false; lpv319.volume = Math.min(1, Math.round((lpv319.volume + volStep297() / 100) * 100) / 100); vpMuteChipW30(lpv319); }'
DOWN_OLD = 'else if (k === "ArrowDown") { lpv319.muted = false; lpv319.volume = Math.max(0, Math.round((lpv319.volume - volStep297() / 100) * 100) / 100); }'
DOWN_NEW = 'else if (k === "ArrowDown") { lpv319.muted = false; lpv319.volume = Math.max(0, Math.round((lpv319.volume - volStep297() / 100) * 100) / 100); vpMuteChipW30(lpv319); }'
PLUS_OLD = 'else if (k === "+" || k === "=") { lpv319.muted = false; lpv319.volume = Math.min(1, Math.round((lpv319.volume + volStep297() / 100) * 100) / 100); }'
PLUS_NEW = 'else if (k === "+" || k === "=") { lpv319.muted = false; lpv319.volume = Math.min(1, Math.round((lpv319.volume + volStep297() / 100) * 100) / 100); vpMuteChipW30(lpv319); }'
MINUS_OLD = 'else if (k === "-" || k === "_") { lpv319.muted = false; lpv319.volume = Math.max(0, Math.round((lpv319.volume - volStep297() / 100) * 100) / 100); }'
MINUS_NEW = 'else if (k === "-" || k === "_") { lpv319.muted = false; lpv319.volume = Math.max(0, Math.round((lpv319.volume - volStep297() / 100) * 100) / 100); vpMuteChipW30(lpv319); }'

if 'vpMuteChipW30' in s:
    print('w30-mute-chip: already applied to %s' % path)
    raise SystemExit(0)

edits = [(HELPER_OLD, HELPER_NEW), (M_OLD, M_NEW), (UP_OLD, UP_NEW), (DOWN_OLD, DOWN_NEW), (PLUS_OLD, PLUS_NEW), (MINUS_OLD, MINUS_NEW)]
for old, new in edits:
    if s.count(old) != 1:
        sys.exit('w30-mute-chip: an anchor matched %d times - the bundle moved: %s' % (s.count(old), old[:70]))
    s = s.replace(old, new, 1)
open(path, 'w', encoding='utf-8').write(s)
print('w30-mute-chip: edited %s (%d anchors)' % (path, len(edits)))
