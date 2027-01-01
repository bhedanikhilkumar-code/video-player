#!/usr/bin/env python3
# 17128 (w11): the timing-keys guard waits for the row to answer instead of a clock.
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17128'
P = 'tests/round16927-the-timing-keys-know-the-own-subtitle-file.browser.cjs'
OLD1 = "  await p.keyboard.press('F7');\n  await p.waitForTimeout(700);\n  const shifted = await row();"
NEW1 = ("  await p.keyboard.press('F7');\n"
        "  // Round " + NUM + " (w11): both reads came after a fixed 700 ms sleep, so a loaded box could read the row before the app\n"
        "  // had answered and call a working key broken. Each read waits for the row to carry an answer, with an 8 s ceiling.\n"
        "  await p.waitForFunction(() => /shifted by|needs a subtitle/.test(((document.getElementById('lpSubSyncMsg') || {}).textContent || '') + ((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 });\n"
        "  const shifted = await row();")
OLD2 = "  await p.keyboard.press('F7');\n  await p.waitForTimeout(700);\n  const refused = await row();"
NEW2 = ("  await p.keyboard.press('F7');\n"
        "  await p.waitForFunction(() => /shifted by|needs a subtitle/.test(((document.getElementById('lpSubSyncMsg') || {}).textContent || '') + ((document.getElementById('vpToast') || {}).textContent || '')), null, { timeout: 8000 });\n"
        "  const refused = await row();")
t = io.open(P, encoding='utf8').read()
if ('Round ' + NUM) in t:
    print('apply: ' + P + ' already waits on the row')
else:
    for old in (OLD1, OLD2):
        if t.count(old) != 1:
            print('apply: REFUSED - anchor in %d places: %s' % (t.count(old), old.split('\n')[0])); sys.exit(3)
    t = t.replace(OLD1, NEW1).replace(OLD2, NEW2)
    io.open(P, 'w', encoding='utf8', newline='\n').write(t)
    print('apply: ' + P + ' waits on the row\'s answer')
sys.exit(0)
