#!/usr/bin/env python3
"""Round 16154 (w12): round14772 could not run, and read the wrong page when it could."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

p = root / 'tests/round14772-a-reload-that-came-back-on-the-old-build-says-so.browser.cjs'
s = p.read_text(encoding='utf8')
OLD_ROOT = "const root = process.env.VP_ROOT || '/downloads/vp-13303';"
NEW_ROOT = ("// The tree this guard lives in, unless a run says otherwise. The default used to be '/downloads/vp-13303', a copy\n"
            "// that existed only on the box the round was written on: without VP_ROOT the guard read nothing, failed on ENOENT,\n"
            "// and the sweep never measured it.\n"
            "const root = process.env.VP_ROOT || path.resolve(__dirname, '..');")
if OLD_ROOT in s:
    s = s.replace(OLD_ROOT, NEW_ROOT)
if "vp-offline-told.v1" not in s:
    s = s.replace("      localStorage.setItem('vp-tour.v1', '1');",
                  "      localStorage.setItem('vp-tour.v1', '1');\n"
                  "      // Round 16154: without this the app's first-boot offline-save toast takes the toast slot and the note this\n"
                  "      // guard is about never gets it - measured, the toast read \"Saved for offline use...\" and the sentence was\n"
                  "      // nowhere in the page.\n"
                  "      localStorage.setItem('vp-offline-told.v1', '1');")
OLD_WAIT = ("    assert.ok(pressed, 'the update note offers its Reload now chip');\n"
            "    await page.waitForLoadState('load').catch(() => null);")
NEW_WAIT = ("    assert.ok(pressed, 'the update note offers its Reload now chip');\n"
            "    // The reload, not the load state of the page that pressed: this waits for the document that comes back.\n"
            "    await page.waitForFunction(() => document.readyState === 'complete', null, { timeout: 60000 });\n"
            "    // The read-back speaks 1.2 s after the load event (round 13148's lesson in round12657).\n"
            "    await page.waitForTimeout(1600);")
if OLD_WAIT in s:
    s = s.replace(OLD_WAIT, NEW_WAIT)
if "await page.waitForTimeout(700);" not in s:
    s = s.replace("    const pressed = await page.evaluate(() => {",
                  "    // The train: the site is unreachable when the chip is pressed, so the saved shell answers the reload and the page\n"
                  "    // comes back on the bundle it was running - the case this guard is named for. The server is closed rather than the\n"
                  "    // context set offline, because Playwright's offline emulation does not stop the service worker's own fetches.\n"
                  "    await new Promise((r) => server.close(r));\n"
                  "    await page.waitForTimeout(700);\n"
                  "    const pressed = await page.evaluate(() => {")
p.write_text(s, encoding='utf8')
print('prep: 14772 runs from its own tree and reads the page the reload returns')

NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## A guard that could not run, and what it read when it finally did'
SEC = """
## A guard that could not run, and what it read when it finally did

`round14772-a-reload-that-came-back-on-the-old-build-says-so` had never measured anything. Its tree came from
`process.env.VP_ROOT || '/downloads/vp-13303'`, a copy that existed only on the box the round was written on, so every run
without `VP_ROOT` in the environment failed on ENOENT - and a sweep that cannot start a guard reports nothing about it.
Measured with the default pointed at the tree the guard lives in, it came back red on a clean tip, and the reason was
three separate faults in the guard, none of them the app's:

1. The page's first-boot offline-save toast took the toast slot. The guard's init script set the tour, the preferences and
   the library, but not `vp-offline-told.v1`, so at boot the app said "Saved for offline use. The app opens without
   internet; videos still need a connection." into the one element the note is raised in. The sentence the guard asserted
   was nowhere in the document - a text walk found it once, inside the inline script's own source.
2. The guard never closed the server, so the press reloaded from a live site and nothing made the reload come back on the
   old build - the case in its own name. It closes the server before the press now, the way round12657 does, and waits
   700 ms for the shell to take over.
3. It waited for `waitForLoadState('load')` after the press, which the page that pressed had already reached. It waits for
   the document that comes back to be complete, then 1.6 s for the read-back, which speaks 1.2 s after the load event -
   round 13148's lesson, written down in round12657 and not carried here.

Green on a clean tip after the repair, and red under a mutation of the sentence it reads: with `index.html`'s "still on the
old version" changed to "still on an older build" (one occurrence) the guard fails on "the card says the page is still on
the old build", and the card it prints carries the mutated sentence. Nothing a person using the player can see changes:
the app was right all along, and the guard had never said so.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries what this guard did')

dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md',
                           'tests/round14772-a-reload-that-came-back-on-the-old-build-says-so.browser.cjs',
                           'scripts/prep-16154.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))
