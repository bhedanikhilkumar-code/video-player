#!/usr/bin/env python3
"""Round 16720 (w12): the file resume's Undo says where it went, and the guard that pinned the old promise is updated.

Round 16673 made a local file's resume rewind by the chosen seconds and sent the note's Undo to the exact place. Two things
followed that the round did not carry: the Undo's own confirmation said only "Undo" instead of naming where it went, which is
the one thing round 16512 exists to hold the app to, and round 16512's case B still pinned the old promise (the playhead back
at the start). This round fixes both: the confirmation is the app's own translated sentence with the exact place in it, and
the guard asserts the new promise.
"""
import glob
import hashlib
import io
import os
import re
import subprocess
import sys

MARK = 'window.__vpPosUsable8215(t, lenR8812)'
GUARD = 'tests/round16512-the-resumes-undo-says-where-it-went.browser.cjs'
REG = 'docs/guard-health.md'
MANIFEST = 'scripts/bundles.manifest'
INDEX = 'index.html'

OLD = 'function () { try { vid.currentTime = t; } catch (e) {} }, T("Undo"));'
NEW = 'function () { try { vid.currentTime = t; } catch (e) {} }, T("Back at {t} - the place you left this file.").replace("{t}", lfmt(t)));'

G_OLD_BACK = "const BACK = /back at the start|वापस शुरुआत|ફરી શરૂઆત/i;"
G_NEW_BACK = "const BACK = /place you left this file/i;"
G_OLD_B = """    want(afterPress.t !== null && afterPress.t < 0.5, 'B: pressing Alt+Z puts the playhead back at the start (' + afterPress.t + ' s)');"""
G_NEW_B = """    // Round 16720 (w12): the file resume's Undo goes to the exact place the person left, not to the start - round 16673
    // made the rewind safe by keeping that control, so the guard holds the app to the place it promises now.
    want(afterPress.t !== null && resumed.t !== null && Math.abs(afterPress.t - resumed.t) <= 1.5,
      'B: pressing Alt+Z puts the playhead at the exact place (' + afterPress.t + ' s, resumed at ' + resumed.t + ' s)');"""

ROW = """
## The guard my own round left red, and what it was holding

Round 16673 made a local file's resume rewind and sent the note's Undo to the exact place. Two things went with it that the
round did not carry, and both were found by running `round16512-the-resumes-undo-says-where-it-went` on the tip it landed on:

- the Undo's confirmation said only "Undo", so the one sentence round 16512 exists to protect - the undo reports where it put
  the playhead - was gone on this path. It says "Back at 0:09 - the place you left this file." now, the app's own translated
  sentence, with the exact place in it;
- the guard's case B still pinned the old promise ("puts the playhead back at the start"), so the round that changed the
  promise left its guard red. The guard holds the new one now: the playhead lands at the place the person left, and the note
  names it.

The rule this is the second instance of in this lane: a round that changes what a control does has to run the guards that pin
that control, not only its own new guard. The landing gate runs the guards that name the files a round touches, and a bundle
round touches one bundle - so the guards that pin the behaviour inside it are exactly the ones nobody runs.
"""


def run(*args):
    return subprocess.run(list(args), capture_output=True, text=True).stdout.strip()


def main():
    base_env = os.environ.get('VP_BASE')
    if base_env:
        subprocess.run(['git', 'reset', '--hard', '--quiet', base_env], check=True)
    base = run('git', 'rev-parse', 'HEAD')

    mods = [f for f in sorted(glob.glob('app-*.js')) if MARK in io.open(f, encoding='utf-8', errors='replace').read()]
    if len(mods) != 1:
        sys.exit('prep: the resume block is in %d app modules (%s)' % (len(mods), ', '.join(mods)))
    old = mods[0]
    src = io.open(old, encoding='utf-8').read()
    if NEW in src:
        new, data = old, src.encode('utf-8')
    else:
        if src.count(OLD) != 1:
            sys.exit('prep: the undo confirmation is not the shape this round replaces (%d)' % src.count(OLD))
        data = src.replace(OLD, NEW, 1).encode('utf-8')
        new = 'app-%s.%s.js' % (old.split('.')[0].split('-')[1], hashlib.sha1(data).hexdigest()[:10])
        io.open(new, 'wb').write(data)
        if new != old and os.path.exists(old):
            os.remove(old)
    if new != old:
        man = io.open(MANIFEST, encoding='utf-8').read()
        man = re.sub(r'^%s .*$' % re.escape(old), '%s %s' % (new, new.split('.')[-2]), man, flags=re.M)
        io.open(MANIFEST, 'w', encoding='utf-8').write(man)
        html = io.open(INDEX, encoding='utf-8').read()
        html = html.replace('<script src="%s"></script>' % old, '<script src="%s"></script>' % new)
        io.open(INDEX, 'w', encoding='utf-8').write(html)

    g = io.open(GUARD, encoding='utf-8').read()
    if G_NEW_B not in g:
        if g.count(G_OLD_BACK) != 1 or g.count(G_OLD_B) != 1:
            sys.exit('prep: the guard is not the shape this round updates (%d, %d)' % (g.count(G_OLD_BACK), g.count(G_OLD_B)))
        g = g.replace(G_OLD_BACK, G_NEW_BACK, 1).replace(G_OLD_B, G_NEW_B, 1)
        io.open(GUARD, 'w', encoding='utf-8').write(g)

    reg = io.open(REG, encoding='utf-8').read()
    if 'The guard my own round left red' not in reg:
        io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

    files = [INDEX, MANIFEST, new, GUARD, REG, 'scripts/prep-16720.py']
    files = [f for f in dict.fromkeys(files) if os.path.exists(f)]
    declared = files + ([old] if old != new else [])
    mod = 'scripts/patch-module-16720.py'
    subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + declared, check=True, stdout=subprocess.DEVNULL)
    print('base ' + base)
    print('files ' + ' '.join(files))
    print('delete ' + (old if old != new else ''))
    print('patch ' + mod)
    print('prep: bundle %s -> %s (%d bytes)' % (old, new, len(data)))


if __name__ == '__main__':
    main()
