#!/usr/bin/env python3
# 17094 (w11): the clip-batch guard waits for the card's own line to change, not for a clock.
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17094'
P = 'tests/round17040-the-clip-batch-counts-every-line.browser.cjs'
OLD_HEAD = "  const paste = async (txt) => {\n    const hit = await p.evaluate((txt) => {"
NEW_HEAD = ("  // Round " + NUM + " (w11): the read came after a fixed 900 ms sleep, so a loaded box could read the card's line before the\n"
            "  // app had rewritten it and call a working box broken. Each press now waits for the line to become something new than\n"
            "  // it was before the press, on the card's own status element, with an 8 s ceiling.\n"
            "  const line = () => p.evaluate(() => ((document.getElementById('clipState277') || {}).textContent || '').replace(/\\s+/g, ' ').trim());\n"
            "  const paste = async (txt) => {\n    const was = await line();\n    const hit = await p.evaluate((txt) => {")
OLD_TAIL = ("    }, txt);\n    await p.waitForTimeout(900);\n    const read = await p.evaluate(() => ({")
NEW_TAIL = ("    }, txt);\n"
            "    await p.waitForFunction((was) => { const now = ((document.getElementById('clipState277') || {}).textContent || '').replace(/\\s+/g, ' ').trim(); return now.length > 0 && now !== was; }, was, { timeout: 8000 });\n"
            "    const read = await p.evaluate(() => ({")
t = io.open(P, encoding='utf8').read()
if 'const line = ()' in t:
    print('apply: ' + P + ' already waits on the card\'s line')
else:
    for old in (OLD_HEAD, OLD_TAIL):
        if t.count(old) != 1:
            print('apply: REFUSED - anchor in %d places: %s' % (t.count(old), old[:60].replace('\n', ' '))); sys.exit(3)
    t = t.replace(OLD_HEAD, NEW_HEAD).replace(OLD_TAIL, NEW_TAIL)
    io.open(P, 'w', encoding='utf8', newline='\n').write(t)
    print('apply: ' + P + ' waits on the card\'s own line')
sys.exit(0)
