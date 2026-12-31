#!/usr/bin/env python3
# 16880 (w11): the sync-before-subtitles guard dismisses the language picker.
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '16880'
path = 'tests/round6080-sync-before-subtitles.browser.cjs'
A1 = "await p.waitForFunction(()=>window.lpVideo&&lpVideo.readyState>=2,null,{timeout:20000});\n"
N1 = (A1 +
      "// Round " + NUM + " (w11): the language picker (#lp360) is a real modal and the player's keys are stopped while it is on\n"
      "// screen, which is right - but this guard pressed F6 with the picker still up, so the answer it pins was never reached and\n"
      "// the guard has been red on every tree. The picker is dismissed here the way a person dismisses it.\n"
      "await p.evaluate(()=>{const b=document.querySelector('#lp360 .lp360-pick[data-lg=\"en\"]');if(b&&b.getClientRects().length)b.click();});\n"
      "await p.waitForTimeout(500);\n")
A2 = "assert.match(after.msg,/Load a subtitle file first/,'and says to load a file first');\n"
N2 = ("// Round " + NUM + " (w11): the refusal moved to a toast in round 13997, so the line under the row stays empty and the\n"
      "// answer the person gets is \"Subtitle timing needs a subtitle file.\" - this guard still asked for the old sentence.\n"
      "const refused=await p.evaluate(()=>(document.getElementById('vpToast')||{}).textContent||'');\n"
      "assert.match(refused,/Subtitle timing needs a subtitle file/,'and says the timing needs a subtitle file - got '+JSON.stringify(refused));\n")
b = io.open(path, encoding='utf8').read()
if ('Round ' + NUM) in b:
    print('apply: the guard already carries the repair')
else:
    for old, new in ((A1, N1), (A2, N2)):
        if b.count(old) != 1:
            print('apply: REFUSED - an anchor is in %d places' % b.count(old)); sys.exit(3)
        b = b.replace(old, new)
    io.open(path, 'w', encoding='utf8', newline='\n').write(b)
    print('apply: the guard dismisses the picker and asks for the toast sentence')
sys.exit(0)
