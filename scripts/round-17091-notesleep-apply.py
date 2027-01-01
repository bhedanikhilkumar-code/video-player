#!/usr/bin/env python3
# 17091 (w11): the chapter guard waits for the app's own note instead of a clock.
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17091'
P = 'tests/round17000-the-chapter-x-says-so.browser.cjs'
HELPER_ANCHOR = "  const read = () => p.evaluate(() => {"
HELPER = ("  // Round " + NUM + " (w11): three reads of the note came after a fixed 900 ms sleep, so a loaded box could read the note\n"
          "  // before the app had painted it and call a working chip broken. Each read now waits for the sentence the guard is about\n"
          "  // to assert, on the app's own note, and the assertion still reports an empty note if the app never says it.\n"
          "  const noteSays = (re) => p.waitForFunction((src) => new RegExp(src).test(((document.getElementById('vpToast') || {}).textContent || '')),\n"
          "    re.source, { timeout: 8000 });\n"
          + HELPER_ANCHOR)
PAIRS = [
    ("  await p.waitForTimeout(900);\n  const gone = await read();",
     "  await noteSays(/Chapter 1:00 deleted/);\n  const gone = await read();"),
    ("  await p.waitForTimeout(900);\n  const back = await read();",
     "  await noteSays(/Chapter restored/);\n  const back = await read();"),
    ("  await p.waitForTimeout(900);\n  const other = await read();",
     "  await noteSays(/Chapter 4:00 deleted/);\n  const other = await read();"),
]
t = io.open(P, encoding='utf8').read()
if 'noteSays' in t:
    print('apply: ' + P + ' already waits on the note')
else:
    if t.count(HELPER_ANCHOR) != 1:
        print('apply: REFUSED - the read helper is in %d places' % t.count(HELPER_ANCHOR)); sys.exit(3)
    t = t.replace(HELPER_ANCHOR, HELPER)
    for old, new in PAIRS:
        if t.count(old) != 1:
            print('apply: REFUSED - anchor in %d places: %s' % (t.count(old), old.split('\n')[1].strip())); sys.exit(4)
        t = t.replace(old, new)
    io.open(P, 'w', encoding='utf8', newline='\n').write(t)
    print('apply: ' + P + ' waits on the app\'s own note')
sys.exit(0)
