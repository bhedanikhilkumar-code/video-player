#!/usr/bin/env python3
# 17126 (w11): the rating guard waits for the app's own note instead of a clock.
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17126'
P = 'tests/round16964-the-rating-card-names-a-local-file.browser.cjs'
OLD = ("    await p.evaluate((n) => { const s = document.querySelectorAll('.rate-star')[n - 1]; if (s) s.click(); }, n);\n"
       "    await p.waitForTimeout(600);")
NEW = ("    await p.evaluate((n) => { const s = document.querySelectorAll('.rate-star')[n - 1]; if (s) s.click(); }, n);\n"
       "    // Round " + NUM + " (w11): the note was read after a fixed 600 ms sleep, so a loaded box could read it before the app had\n"
       "    // painted it and call a working star broken. The read waits for the note to carry a sentence, with an 8 s ceiling; an app\n"
       "    // that never answers still fails, on the empty note the assertion reports.\n"
       "    await p.waitForFunction(() => (((document.getElementById('vpToast') || {}).textContent || '').trim().length > 0), null, { timeout: 8000 });")
t = io.open(P, encoding='utf8').read()
if ('Round ' + NUM) in t:
    print('apply: ' + P + ' already waits on the note')
else:
    if t.count(OLD) != 1:
        print('apply: REFUSED - anchor in %d places' % t.count(OLD)); sys.exit(3)
    io.open(P, 'w', encoding='utf8', newline='\n').write(t.replace(OLD, NEW))
    print('apply: ' + P + ' waits on the app\'s own note')
sys.exit(0)
