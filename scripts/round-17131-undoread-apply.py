#!/usr/bin/env python3
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17131'
P = 'tests/round12444-a-marked-watched-run-takes-its-saved-position.browser.cjs'
OLD = ("  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });\n"
       "  await p.waitForTimeout(700);\n"
       "  s = await state();")
NEW = ("  await p.evaluate(() => { const u = document.querySelector('#vpToast .vp-undo'); if (u) u.click(); });\n"
       "  // Round " + NUM + " (w11): the undo's result was read after a fixed 700 ms sleep, so a loaded box could read it before the\n"
       "  // app had put the record back. The read waits for the app's own store to hold the position again, 8 s ceiling.\n"
       "  await p.waitForFunction(() => { const r = localStorage.getItem('vp-resume.v1'); try { return !!r && JSON.parse(r).t === 120; } catch (e) { return false; } }, null, { timeout: 8000 });\n"
       "  s = await state();")
t = io.open(P, encoding='utf8').read()
if ('Round ' + NUM) in t:
    print('apply: already waits on the store')
else:
    if t.count(OLD) != 1:
        print('apply: REFUSED - anchor in %d places' % t.count(OLD)); sys.exit(3)
    io.open(P, 'w', encoding='utf8', newline='\n').write(t.replace(OLD, NEW))
    print('apply: ' + P + ' waits on the app\'s own store')
sys.exit(0)
