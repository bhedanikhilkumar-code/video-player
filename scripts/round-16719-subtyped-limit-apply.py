#!/usr/bin/env python3
# 16719 (w11): the typed subtitle timing says when the number hit the limit.
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16719'
A1 = '    var t = Math.max(-60, Math.min(60, Math.round(n * 10) / 10));'
N1 = ('    var want' + NUM + ' = Math.round(n * 10) / 10;\n'
      '    var t = Math.max(-60, Math.min(60, want' + NUM + '));\n'
      '    /* Round ' + NUM + ' (w11): typing a number past the one-minute ceiling quietly applied 60 instead, and the\n'
      '       line under it reported the number the app had chosen as if it were the one the person typed - while the\n'
      '       chips on the same row, pressed into the same ceiling, say "The subtitle timing is already at its limit."\n'
      '       Measured on the base with a thirty-second file and four cues: typing 90 read "Subtitles shifted by\n'
      '       +60.0 s." and the box rewrote 90 to 60 with nothing said. The typed path now says the same sentence the\n'
      '       chips say, with the value it settled on. */\n'
      '    var limit' + NUM + ' = want' + NUM + ' !== t ? " " + T("The subtitle timing is already at its limit.") + " (" + fmtOffN(t) + ")" : "";')
A2 = ('          msg.textContent = T("Subtitles shifted by ") + fmtOffN(own9391.off) + "." + (gone9391 ? " " + T("Cues removed before the start:") + " " + gone9391 : "") + pastEndNoteOwn9397();')
N2 = ('          msg.textContent = T("Subtitles shifted by ") + fmtOffN(own9391.off) + "." + (gone9391 ? " " + T("Cues removed before the start:") + " " + gone9391 : "") + pastEndNoteOwn9397() + limit' + NUM + ';')
A3 = ('    // chips say now, in the same words.\n'
      '    say5533Set(function () { msg.textContent = T("Subtitles shifted by ") + fmtOff() + "." + (shiftedAway5531 ? " " + T("Cues removed before the start:") + " " + shiftedAway5531 : "") + pastEndNote5531(); });')
N3 = ('    // chips say now, in the same words.\n'
      '    say5533Set(function () { msg.textContent = T("Subtitles shifted by ") + fmtOff() + "." + (shiftedAway5531 ? " " + T("Cues removed before the start:") + " " + shiftedAway5531 : "") + pastEndNote5531() + limit' + NUM + '; });')
path = 'index.html'
b = io.open(path, encoding='utf8').read()
if ('limit' + NUM) in b:
    print('apply: index.html already carries the limit note')
else:
    for old, new in ((A1, N1), (A2, N2), (A3, N3)):
        if b.count(old) != 1:
            print('apply: REFUSED - an anchor is in %d places' % b.count(old)); sys.exit(3)
        b = b.replace(old, new)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: index.html carries the limit note')
sys.exit(0)
